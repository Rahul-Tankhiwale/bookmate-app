import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { Book } from '../../src/models/Book.js';
import { BorrowTransaction } from '../../src/models/BorrowTransaction.js';
import { GeoCache } from '../../src/models/GeoCache.js';
import { Notification } from '../../src/models/Notification.js';
import { Request } from '../../src/models/Request.js';
import { User } from '../../src/models/User.js';
import { clearTestDB, setupTestDB, teardownTestDB } from '../setup.js';

const app = createApp();

async function createUserWithBook(name, email, bookTitle) {
  const reg = await request(app).post('/api/v1/auth/register').send({
    fullName: name,
    email,
    whatsappNumber: '9876543210',
    password: 'Password@123',
    country: 'India',
    state: 'Maharashtra',
    city: 'Pune',
    pinCode: '411038',
  });
  const token = reg.body.data.accessToken;
  const userId = reg.body.data.user._id;

  let book = null;
  if (bookTitle) {
    const bookRes = await request(app)
      .post('/api/v1/books')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: bookTitle,
        author: 'Joshua Bloch',
        category: 'Technology',
        condition: 'Like New',
        listingMode: 'both',
      });
    book = bookRes.body.data.book;
  }

  return { token, userId, book };
}

describe('Concurrency & Lifecycle: Borrowing & Exchange Engine', () => {
  beforeAll(async () => {
    await setupTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
    await GeoCache.create({
      pinCode: '411038',
      city: 'Pune',
      state: 'Maharashtra',
      geo: { type: 'Point', coordinates: [73.8077, 18.5074] },
      provider: 'seed',
    });
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  it('TC-CON-01: Rahul sends a borrowing request 5 times -> only ONE active request created', async () => {
    const priya = await createUserWithBook('Priya', 'priya@example.com', 'Effective Java');
    const rahul = await createUserWithBook('Rahul', 'rahul@example.com', null);

    // 5 parallel requests with distinct keys (double-click / spam test)
    const calls = Array.from({ length: 5 }, (_, idx) =>
      request(app)
        .post('/api/v1/requests')
        .set('Authorization', `Bearer ${rahul.token}`)
        .send({
          bookId: priya.book._id,
          requestType: 'borrow',
          idempotencyKey: `spam-key-${idx}-abcdef`,
        })
    );

    const responses = await Promise.all(calls);
    const createdCount = responses.filter((r) => r.status === 201).length;
    const conflictCount = responses.filter((r) => r.status === 409).length;

    expect(createdCount).toBe(1);
    expect(conflictCount).toBe(4);

    const dbCount = await Request.countDocuments({
      bookId: priya.book._id,
      requesterId: rahul.userId,
    });
    expect(dbCount).toBe(1);

    // Same idempotencyKey retry returns 200 idempotently
    const retryRes = await request(app)
      .post('/api/v1/requests')
      .set('Authorization', `Bearer ${rahul.token}`)
      .send({
        bookId: priya.book._id,
        requestType: 'borrow',
        idempotencyKey: responses.find((r) => r.status === 201).body.data.request.idempotencyKey,
      });
    expect(retryRes.status).toBe(200);
  });

  it('TC-CON-02 & TC-CON-03: Rahul & Amit both request (Pending), Priya accepts Rahul -> Book Reserved & Amit closed', async () => {
    const priya = await createUserWithBook('Priya', 'priya@example.com', 'Effective Java');
    const rahul = await createUserWithBook('Rahul', 'rahul@example.com', null);
    const amit = await createUserWithBook('Amit', 'amit@example.com', null);

    const [rRahul, rAmit] = await Promise.all([
      request(app)
        .post('/api/v1/requests')
        .set('Authorization', `Bearer ${rahul.token}`)
        .send({ bookId: priya.book._id, requestType: 'borrow' }),
      request(app)
        .post('/api/v1/requests')
        .set('Authorization', `Bearer ${amit.token}`)
        .send({ bookId: priya.book._id, requestType: 'borrow' }),
    ]);

    expect(rRahul.status).toBe(201);
    expect(rAmit.status).toBe(201);

    const rahulReqId = rRahul.body.data.request._id;
    const amitReqId = rAmit.body.data.request._id;

    // Priya accepts Rahul's request
    const acceptRes = await request(app)
      .patch(`/api/v1/requests/${rahulReqId}/accept`)
      .set('Authorization', `Bearer ${priya.token}`)
      .send();

    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.data.closedCompetingRequests).toBe(1);

    const updatedBook = await Book.findById(priya.book._id);
    const updatedRahulReq = await Request.findById(rahulReqId);
    const updatedAmitReq = await Request.findById(amitReqId);
    const txnCount = await BorrowTransaction.countDocuments({ bookId: priya.book._id });

    expect(updatedBook.status).toBe('Reserved');
    expect(updatedRahulReq.status).toBe('Accepted');
    expect(updatedAmitReq.status).toBe('Rejected');
    expect(updatedAmitReq.closureReason).toContain('reserved for another requester');
    expect(txnCount).toBe(1);

    // Notifications created for Rahul and Amit
    const amitNotif = await Notification.findOne({
      recipientId: amit.userId,
      type: 'REQUEST_REJECTED',
    });
    expect(amitNotif).toBeTruthy();

    // Amit is allowed to re-request ONLY if book later becomes Available again (checked after return)
  });

  it('TC-CON-04: Two acceptance operations execute simultaneously -> ONLY ONE succeeds', async () => {
    const priya = await createUserWithBook('Priya', 'priya@example.com', 'Effective Java');
    const rahul = await createUserWithBook('Rahul', 'rahul@example.com', null);
    const amit = await createUserWithBook('Amit', 'amit@example.com', null);

    const rRahul = await request(app)
      .post('/api/v1/requests')
      .set('Authorization', `Bearer ${rahul.token}`)
      .send({ bookId: priya.book._id, requestType: 'borrow' });
    const rAmit = await request(app)
      .post('/api/v1/requests')
      .set('Authorization', `Bearer ${amit.token}`)
      .send({ bookId: priya.book._id, requestType: 'borrow' });

    const [acc1, acc2] = await Promise.all([
      request(app)
        .patch(`/api/v1/requests/${rRahul.body.data.request._id}/accept`)
        .set('Authorization', `Bearer ${priya.token}`)
        .send(),
      request(app)
        .patch(`/api/v1/requests/${rAmit.body.data.request._id}/accept`)
        .set('Authorization', `Bearer ${priya.token}`)
        .send(),
    ]);

    const statuses = [acc1.status, acc2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);

    const acceptedCount = await Request.countDocuments({
      bookId: priya.book._id,
      status: 'Accepted',
    });
    const activeTxnCount = await BorrowTransaction.countDocuments({
      bookId: priya.book._id,
      status: 'Reserved',
    });
    expect(acceptedCount).toBe(1);
    expect(activeTxnCount).toBe(1);
  });

  it('TC-CON-05: MongoDB transaction fails halfway through -> ALL changes roll back cleanly', async () => {
    const priya = await createUserWithBook('Priya', 'priya@example.com', 'System Design');
    const rahul = await createUserWithBook('Rahul', 'rahul@example.com', null);

    const reqRes = await request(app)
      .post('/api/v1/requests')
      .set('Authorization', `Bearer ${rahul.token}`)
      .send({ bookId: priya.book._id, requestType: 'borrow' });

    const createSpy = vi
      .spyOn(BorrowTransaction, 'create')
      .mockRejectedValueOnce(new Error('Simulated mid-transaction DB failure'));

    const failAccept = await request(app)
      .patch(`/api/v1/requests/${reqRes.body.data.request._id}/accept`)
      .set('Authorization', `Bearer ${priya.token}`)
      .send();

    createSpy.mockRestore();

    expect(failAccept.status).toBe(500);

    // Verify full rollback: Book must still be Available and Request still Pending
    const bookAfter = await Book.findById(priya.book._id);
    const reqAfter = await Request.findById(reqRes.body.data.request._id);
    const txnAfter = await BorrowTransaction.countDocuments({ bookId: priya.book._id });

    expect(bookAfter.status).toBe('Available');
    expect(reqAfter.status).toBe('Pending');
    expect(txnAfter).toBe(0);
  });

  it('TC-CON-06, TC-EXP-01 & EC-030: Handover, overdue non-auto-return, return-before-handover guard, and return confirmation', async () => {
    const priya = await createUserWithBook('Priya', 'priya@example.com', 'Clean Code');
    const rahul = await createUserWithBook('Rahul', 'rahul@example.com', null);

    const reqRes = await request(app)
      .post('/api/v1/requests')
      .set('Authorization', `Bearer ${rahul.token}`)
      .send({ bookId: priya.book._id, requestType: 'borrow' });

    const accRes = await request(app)
      .patch(`/api/v1/requests/${reqRes.body.data.request._id}/accept`)
      .set('Authorization', `Bearer ${priya.token}`)
      .send();

    const txnId = accRes.body.data.transaction._id;

    // EC-030: Attempting return before handover must fail (409)
    const earlyReturn = await request(app)
      .patch(`/api/v1/transactions/${txnId}/confirm-return`)
      .set('Authorization', `Bearer ${priya.token}`)
      .send();
    expect(earlyReturn.status).toBe(409);

    // Owner must NOT see borrower's handover OTP; borrower DOES see it
    const ownerView = await request(app)
      .get(`/api/v1/transactions/${txnId}`)
      .set('Authorization', `Bearer ${priya.token}`);
    expect(ownerView.body.data.transaction.myHandoverOtp).toBeNull();

    const borrowerView = await request(app)
      .get(`/api/v1/transactions/${txnId}`)
      .set('Authorization', `Bearer ${rahul.token}`);
    const handoverOtp = borrowerView.body.data.transaction.myHandoverOtp;
    expect(handoverOtp).toMatch(/^\d{4}$/);

    // Missing or wrong OTP must fail (400 INVALID_HANDOVER_OTP)
    const wrongOtpHandover = await request(app)
      .patch(`/api/v1/transactions/${txnId}/handover`)
      .set('Authorization', `Bearer ${priya.token}`)
      .send({ otp: handoverOtp === '0000' ? '1111' : '0000' });
    expect(wrongOtpHandover.status).toBe(400);
    expect(wrongOtpHandover.body.code).toBe('INVALID_HANDOVER_OTP');

    // Owner confirms handover with borrower's 4-digit OTP
    const handover = await request(app)
      .patch(`/api/v1/transactions/${txnId}/handover`)
      .set('Authorization', `Bearer ${priya.token}`)
      .send({ otp: handoverOtp });
    expect(handover.status).toBe(200);
    expect(handover.body.data.transaction.status).toBe('Borrowed');
    const returnOtp = handover.body.data.transaction.myReturnOtp;
    expect(returnOtp).toMatch(/^\d{4}$/);

    // Borrower must NOT see owner's return OTP
    const borrowerBorrowedView = await request(app)
      .get(`/api/v1/transactions/${txnId}`)
      .set('Authorization', `Bearer ${rahul.token}`);
    expect(borrowerBorrowedView.body.data.transaction.myReturnOtp).toBeNull();

    // Simulate dueDate passed -> book MUST stay Borrowed (never auto-returned!) with isOverdue=true
    await BorrowTransaction.findByIdAndUpdate(txnId, {
      dueDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
    });
    const listRes = await request(app)
      .get('/api/v1/transactions')
      .set('Authorization', `Bearer ${priya.token}`);
    expect(listRes.body.data.items[0].status).toBe('Borrowed');
    expect(listRes.body.data.items[0].isOverdue).toBe(true);
    const bookWhileOverdue = await Book.findById(priya.book._id);
    expect(bookWhileOverdue.status).toBe('Borrowed');

    // Wrong return OTP must fail (400 INVALID_RETURN_OTP)
    const wrongOtpReturn = await request(app)
      .patch(`/api/v1/transactions/${txnId}/initiate-return`)
      .set('Authorization', `Bearer ${rahul.token}`)
      .send({ returnNotes: 'Attempt', otp: returnOtp === '9999' ? '8888' : '9999' });
    expect(wrongOtpReturn.status).toBe(400);
    expect(wrongOtpReturn.body.code).toBe('INVALID_RETURN_OTP');

    // Borrower initiates return with owner's 4-digit return OTP
    const initRet = await request(app)
      .patch(`/api/v1/transactions/${txnId}/initiate-return`)
      .set('Authorization', `Bearer ${rahul.token}`)
      .send({ returnNotes: 'Left with security desk', otp: returnOtp });
    expect(initRet.status).toBe(200);
    expect(initRet.body.data.transaction.status).toBe('ReturnPending');
    expect(initRet.body.data.transaction.returnOtpVerified).toBe(true);

    // Owner confirms return -> Completed & Book Available again
    const confRet = await request(app)
      .patch(`/api/v1/transactions/${txnId}/confirm-return`)
      .set('Authorization', `Bearer ${priya.token}`)
      .send();
    expect(confRet.status).toBe(200);
    expect(confRet.body.data.transaction.status).toBe('Completed');

    const finalBook = await Book.findById(priya.book._id);
    expect(finalBook.status).toBe('Available');
  });

  it('TC-CON-07: Exchange reserves BOTH books atomically and prevents double-booking of offered book', async () => {
    const priya = await createUserWithBook('Priya', 'priya@example.com', 'Design Patterns');
    const amit = await createUserWithBook('Amit', 'amit@example.com', 'Refactoring');
    const rahul = await createUserWithBook('Rahul', 'rahul@example.com', 'Dune');

    // Rahul offers "Dune" in exchange for BOTH Priya's book and Amit's book
    const r1 = await request(app)
      .post('/api/v1/requests')
      .set('Authorization', `Bearer ${rahul.token}`)
      .send({
        bookId: priya.book._id,
        requestType: 'exchange',
        offeredBookId: rahul.book._id,
      });
    const r2 = await request(app)
      .post('/api/v1/requests')
      .set('Authorization', `Bearer ${rahul.token}`)
      .send({
        bookId: amit.book._id,
        requestType: 'exchange',
        offeredBookId: rahul.book._id,
      });

    expect(r1.status).toBe(201);
    expect(r2.status).toBe(201);

    // Priya & Amit accept concurrently — only one exchange can claim Rahul's "Dune"
    const [a1, a2] = await Promise.all([
      request(app)
        .patch(`/api/v1/requests/${r1.body.data.request._id}/accept`)
        .set('Authorization', `Bearer ${priya.token}`)
        .send(),
      request(app)
        .patch(`/api/v1/requests/${r2.body.data.request._id}/accept`)
        .set('Authorization', `Bearer ${amit.token}`)
        .send(),
    ]);

    expect([a1.status, a2.status].sort((x, y) => x - y)).toEqual([200, 409]);
  });

  it('EC-029: Lazy 72h reservation expiry releases book back to Available', async () => {
    const priya = await createUserWithBook('Priya', 'priya@example.com', 'Deep Work');
    const rahul = await createUserWithBook('Rahul', 'rahul@example.com', null);

    const reqRes = await request(app)
      .post('/api/v1/requests')
      .set('Authorization', `Bearer ${rahul.token}`)
      .send({ bookId: priya.book._id, requestType: 'borrow' });
    const accRes = await request(app)
      .patch(`/api/v1/requests/${reqRes.body.data.request._id}/accept`)
      .set('Authorization', `Bearer ${priya.token}`)
      .send();

    await BorrowTransaction.findByIdAndUpdate(accRes.body.data.transaction._id, {
      reservationExpiresAt: new Date(Date.now() - 1000),
    });

    // Reading transactions triggers lazy expiry cleanup
    const txns = await request(app)
      .get('/api/v1/transactions')
      .set('Authorization', `Bearer ${priya.token}`);
    expect(txns.body.data.items[0].status).toBe('Expired');

    const book = await Book.findById(priya.book._id);
    expect(book.status).toBe('Available');
  });

  it('tracks completedShares, enforces Completed-only & one-time reviews, and surfaces owner trustStats on discovery & book details', async () => {
    const priya = await createUserWithBook('Priya', 'priya-rev@example.com', 'Clean Architecture');
    const rahul = await createUserWithBook('Rahul', 'rahul-rev@example.com', null);
    const outsider = await createUserWithBook('Amit', 'amit-rev@example.com', null);

    const reqRes = await request(app)
      .post('/api/v1/requests')
      .set('Authorization', `Bearer ${rahul.token}`)
      .send({ bookId: priya.book._id, requestType: 'borrow' });
    const accRes = await request(app)
      .patch(`/api/v1/requests/${reqRes.body.data.request._id}/accept`)
      .set('Authorization', `Bearer ${priya.token}`)
      .send();
    const txnId = accRes.body.data.transaction._id;

    // Cannot review before transaction reaches Completed (409)
    const earlyReview = await request(app)
      .post(`/api/v1/transactions/${txnId}/reviews`)
      .set('Authorization', `Bearer ${rahul.token}`)
      .send({ rating: 5, comment: 'Too early!' });
    expect(earlyReview.status).toBe(409);

    // Complete handover -> return -> confirm return using role-scoped OTPs
    const rahulTxnRes = await request(app)
      .get(`/api/v1/transactions/${txnId}`)
      .set('Authorization', `Bearer ${rahul.token}`);
    const handoverOtp = rahulTxnRes.body.data.transaction.myHandoverOtp;

    const handoverRes = await request(app)
      .patch(`/api/v1/transactions/${txnId}/handover`)
      .set('Authorization', `Bearer ${priya.token}`)
      .send({ otp: handoverOtp });
    const returnOtp = handoverRes.body.data.transaction.myReturnOtp;

    await request(app)
      .patch(`/api/v1/transactions/${txnId}/initiate-return`)
      .set('Authorization', `Bearer ${rahul.token}`)
      .send({ otp: returnOtp });
    const doneRes = await request(app)
      .patch(`/api/v1/transactions/${txnId}/confirm-return`)
      .set('Authorization', `Bearer ${priya.token}`)
      .send();
    expect(doneRes.status).toBe(200);

    // Outsider cannot review someone else's transaction (403)
    const outsiderRev = await request(app)
      .post(`/api/v1/transactions/${txnId}/reviews`)
      .set('Authorization', `Bearer ${outsider.token}`)
      .send({ rating: 1 });
    expect(outsiderRev.status).toBe(403);

    // Borrower reviews owner (5 stars)
    const borrowerRev = await request(app)
      .post(`/api/v1/transactions/${txnId}/reviews`)
      .set('Authorization', `Bearer ${rahul.token}`)
      .send({
        rating: 5,
        comment: 'Book was spotless and pickup was super smooth.',
        tags: ['Punctual Handover', 'Condition As Described'],
      });
    expect(borrowerRev.status).toBe(201);
    expect(borrowerRev.body.data.revieweeTrustStats).toEqual({
      averageRating: 5,
      ratingsCount: 1,
      completedShares: 1,
    });

    // Duplicate review by borrower is rejected (409)
    const dupRev = await request(app)
      .post(`/api/v1/transactions/${txnId}/reviews`)
      .set('Authorization', `Bearer ${rahul.token}`)
      .send({ rating: 4 });
    expect(dupRev.status).toBe(409);

    // Owner reviews borrower (4 stars)
    const ownerRev = await request(app)
      .post(`/api/v1/transactions/${txnId}/reviews`)
      .set('Authorization', `Bearer ${priya.token}`)
      .send({
        rating: 4,
        comment: 'Returned right on time.',
        tags: ['Smooth Return'],
      });
    expect(ownerRev.status).toBe(201);
    expect(ownerRev.body.data.revieweeTrustStats.averageRating).toBe(4);
    expect(ownerRev.body.data.revieweeTrustStats.ratingsCount).toBe(1);

    // Transactions endpoint attaches myReview
    const rahulTxns = await request(app)
      .get('/api/v1/transactions?status=history')
      .set('Authorization', `Bearer ${rahul.token}`);
    expect(rahulTxns.body.data.items[0].myReview.rating).toBe(5);

    // Discovery & BookDetailsPage expose owner trustStats & recent reviews
    const discoverRes = await request(app)
      .get('/api/v1/books/discover')
      .set('Authorization', `Bearer ${rahul.token}`);
    const discoveredBook = discoverRes.body.data.items.find(
      (b) => b._id === priya.book._id
    );
    expect(discoveredBook.owner.trustStats).toEqual({
      averageRating: 5,
      ratingsCount: 1,
      completedShares: 1,
    });

    const detailRes = await request(app).get(`/api/v1/books/${priya.book._id}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.book.owner.trustStats).toEqual({
      averageRating: 5,
      ratingsCount: 1,
      completedShares: 1,
    });
    expect(detailRes.body.data.book.ownerReviews).toHaveLength(1);
    expect(detailRes.body.data.book.ownerReviews[0].comment).toContain('Book was spotless');

    const userRevRes = await request(app).get(`/api/v1/users/${priya.userId}/reviews`);
    expect(userRevRes.status).toBe(200);
    expect(userRevRes.body.data.reviews).toHaveLength(1);

    // Personal Impact Stats reflect accurate shares, local reads & money saved
    const priyaImpact = await request(app)
      .get('/api/v1/users/me/impact')
      .set('Authorization', `Bearer ${priya.token}`);
    expect(priyaImpact.status).toBe(200);
    expect(priyaImpact.body.data.impact.totalBooksShared).toBe(1);
    expect(priyaImpact.body.data.impact.totalListedBooks).toBe(1);

    const rahulImpact = await request(app)
      .get('/api/v1/users/me/impact')
      .set('Authorization', `Bearer ${rahul.token}`);
    expect(rahulImpact.status).toBe(200);
    expect(rahulImpact.body.data.impact.booksReadLocally).toBe(1);
    expect(rahulImpact.body.data.impact.estimatedMoneySavedInr).toBe(350);
  });

  it('enforces admin RBAC, moderates disputes, releases book & suspends repeat offenders', async () => {
    const priya = await createUserWithBook('Priya Owner', 'priya-adm@example.com', 'Sapiens');
    const rahul = await createUserWithBook('Rahul Borrower', 'rahul-adm@example.com', null);
    const adminUser = await createUserWithBook('Admin Moderator', 'admin@example.com', null);

    // Non-admin cannot access admin moderation endpoints (403)
    const nonAdminBlock = await request(app)
      .get('/api/v1/admin/disputes')
      .set('Authorization', `Bearer ${priya.token}`);
    expect(nonAdminBlock.status).toBe(403);

    // Promote adminUser in DB and log in to obtain admin JWT
    await User.findByIdAndUpdate(adminUser.userId, { role: 'admin' });
    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@example.com',
      password: 'Password@123',
    });
    const adminToken = adminLogin.body.data.accessToken;

    // Create borrow -> handover -> file DAMAGED_BOOK dispute
    const reqRes = await request(app)
      .post('/api/v1/requests')
      .set('Authorization', `Bearer ${rahul.token}`)
      .send({ bookId: priya.book._id, requestType: 'borrow' });
    const accRes = await request(app)
      .patch(`/api/v1/requests/${reqRes.body.data.request._id}/accept`)
      .set('Authorization', `Bearer ${priya.token}`)
      .send();
    const txnId = accRes.body.data.transaction._id;
    const rahulTxn = await request(app)
      .get(`/api/v1/transactions/${txnId}`)
      .set('Authorization', `Bearer ${rahul.token}`);
    await request(app)
      .patch(`/api/v1/transactions/${txnId}/handover`)
      .set('Authorization', `Bearer ${priya.token}`)
      .send({ otp: rahulTxn.body.data.transaction.myHandoverOtp });

    const disputeRes = await request(app)
      .post('/api/v1/disputes')
      .set('Authorization', `Bearer ${priya.token}`)
      .send({
        transactionId: txnId,
        category: 'DAMAGED_BOOK',
        description: 'Returned with torn cover and coffee stains across pages.',
      });
    expect(disputeRes.status).toBe(201);
    const disputeId = disputeRes.body.data.dispute._id;

    // Admin fetches moderation queue
    const queueRes = await request(app)
      .get('/api/v1/admin/disputes?status=Open')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(queueRes.status).toBe(200);
    expect(queueRes.body.data.items).toHaveLength(1);
    expect(queueRes.body.data.summary.openCount).toBe(1);

    // Admin resolves dispute, suspends reported borrower, and releases book
    const modRes = await request(app)
      .patch(`/api/v1/admin/disputes/${disputeId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'Resolved',
        resolutionNotes: 'Confirmed damage from owner report; borrower suspended.',
        suspendReportedUser: true,
        bookStatusOverride: 'Available',
      });
    expect(modRes.status).toBe(200);
    expect(modRes.body.data.dispute.status).toBe('Resolved');

    const releasedBook = await Book.findById(priya.book._id);
    expect(releasedBook.status).toBe('Available');

    // Suspended borrower's JWT is revoked immediately and login is blocked with 403
    const revokedCheck = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${rahul.token}`);
    expect(revokedCheck.status).toBe(401);

    const blockedLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'rahul-adm@example.com',
      password: 'Password@123',
    });
    expect(blockedLogin.status).toBe(403);
    expect(blockedLogin.body.code).toBe('ACCOUNT_SUSPENDED');

    // Admin user directory reflects dispute count & allows reactivation
    const usersRes = await request(app)
      .get('/api/v1/admin/users?accountStatus=suspended')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(usersRes.status).toBe(200);
    expect(usersRes.body.data.items[0].disputesAgainstCount).toBe(1);

    const reactivateRes = await request(app)
      .patch(`/api/v1/admin/users/${rahul.userId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'active' });
    expect(reactivateRes.status).toBe(200);
    expect(reactivateRes.body.data.user.accountStatus).toBe('active');
  });

  it('locks handover OTP verification for 15 minutes after 5 failed attempts (429 OTP_LOCKED)', async () => {
    const priya = await createUserWithBook('Priya OTP', 'priya-otp@example.com', 'Clean Code');
    const rahul = await createUserWithBook('Rahul OTP', 'rahul-otp@example.com', null);

    const reqRes = await request(app)
      .post('/api/v1/requests')
      .set('Authorization', `Bearer ${rahul.token}`)
      .send({ bookId: priya.book._id, requestType: 'borrow' });

    const accRes = await request(app)
      .patch(`/api/v1/requests/${reqRes.body.data.request._id}/accept`)
      .set('Authorization', `Bearer ${priya.token}`)
      .send();
    const txnId = accRes.body.data.transaction._id;

    const borrowerView = await request(app)
      .get(`/api/v1/transactions/${txnId}`)
      .set('Authorization', `Bearer ${rahul.token}`);
    const validOtp = borrowerView.body.data.transaction.myHandoverOtp;
    const wrongOtp = validOtp === '0000' ? '1111' : '0000';

    for (let i = 1; i <= 4; i += 1) {
      const failRes = await request(app)
        .patch(`/api/v1/transactions/${txnId}/handover`)
        .set('Authorization', `Bearer ${priya.token}`)
        .send({ otp: wrongOtp });
      expect(failRes.status).toBe(400);
      expect(failRes.body.code).toBe('INVALID_HANDOVER_OTP');
    }

    // 5th failed attempt triggers 15-minute lockout (429 OTP_LOCKED)
    const fifthFail = await request(app)
      .patch(`/api/v1/transactions/${txnId}/handover`)
      .set('Authorization', `Bearer ${priya.token}`)
      .send({ otp: wrongOtp });
    expect(fifthFail.status).toBe(429);
    expect(fifthFail.body.code).toBe('OTP_LOCKED');

    // Even valid OTP is blocked while locked
    const lockedRes = await request(app)
      .patch(`/api/v1/transactions/${txnId}/handover`)
      .set('Authorization', `Bearer ${priya.token}`)
      .send({ otp: validOtp });
    expect(lockedRes.status).toBe(429);
    expect(lockedRes.body.code).toBe('OTP_LOCKED');
  });
});
