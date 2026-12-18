import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { GeoCache } from '../../src/models/GeoCache.js';
import { Notification } from '../../src/models/Notification.js';
import * as emailService from '../../src/services/emailService.js';
import { clearTestDB, setupTestDB, teardownTestDB } from '../setup.js';

const app = createApp();

async function registerUser(fullName, email, whatsappNumber = '9876543210') {
  const res = await request(app).post('/api/v1/auth/register').send({
    fullName,
    email,
    whatsappNumber,
    password: 'Password@123',
    country: 'India',
    state: 'Maharashtra',
    city: 'Pune',
    pinCode: '411038',
  });
  return {
    token: res.body.data.accessToken,
    user: res.body.data.user,
  };
}

describe('Integration: Dual-Channel Notifications (Platform + Email)', () => {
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

  it('escapes HTML safely in notification emails', () => {
    const html = emailService.buildNotificationEmailHtml({
      recipientName: 'Priya <script>alert(1)</script>',
      title: 'New Request',
      message: 'Book "Clean <Code>" requested',
      ctaUrl: 'http://localhost:5173/requests/incoming',
    });
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('strips whitespace from Gmail App Passwords cleanly', () => {
    expect(emailService.normalizeSmtpPass('abcd efgh ijkl mnop')).toBe('abcdefghijklmnop');
  });

  it('sends both platform notification and email on borrow request & acceptance, respecting emailNotificationsEnabled', async () => {
    const emailSpy = vi
      .spyOn(emailService, 'sendTransactionalEmail')
      .mockResolvedValue({ sent: true, provider: 'smtp' });

    const priya = await registerUser('Priya', 'priya@example.com');
    const rahul = await registerUser('Rahul', 'rahul@example.com');

    const bookRes = await request(app)
      .post('/api/v1/books')
      .set('Authorization', `Bearer ${priya.token}`)
      .send({
        title: 'Clean Code',
        author: 'Robert C. Martin',
        category: 'Technology',
        condition: 'Good',
      });

    // Request triggers REQUEST_RECEIVED notification + email to Priya
    const reqRes = await request(app)
      .post('/api/v1/requests')
      .set('Authorization', `Bearer ${rahul.token}`)
      .send({ bookId: bookRes.body.data.book._id, requestType: 'borrow' });
    expect(reqRes.status).toBe(201);

    const priyaNotif = await Notification.findOne({
      recipientId: priya.user._id,
      type: 'REQUEST_RECEIVED',
    });
    expect(priyaNotif).toBeTruthy();
    expect(priyaNotif.emailStatus).toBe('sent');
    expect(emailSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        toEmail: 'priya@example.com',
        subject: '[BookMate] New Borrowing Request',
      })
    );

    // Rahul turns off email notifications -> still gets platform notification, no email sent
    const prefRes = await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${rahul.token}`)
      .send({ emailNotificationsEnabled: false });
    expect(prefRes.status).toBe(200);
    expect(prefRes.body.data.user.emailNotificationsEnabled).toBe(false);

    emailSpy.mockClear();

    const accRes = await request(app)
      .patch(`/api/v1/requests/${reqRes.body.data.request._id}/accept`)
      .set('Authorization', `Bearer ${priya.token}`)
      .send();
    expect(accRes.status).toBe(200);

    const rahulNotif = await Notification.findOne({
      recipientId: rahul.user._id,
      type: 'REQUEST_ACCEPTED',
    });
    expect(rahulNotif).toBeTruthy();
    expect(rahulNotif.emailStatus).toBe('skipped');
    expect(emailSpy).not.toHaveBeenCalled();

    emailSpy.mockRestore();
  });

  it('EC-028: keeps core booking intact if email delivery fails', async () => {
    const emailSpy = vi
      .spyOn(emailService, 'sendTransactionalEmail')
      .mockResolvedValue({ sent: false, error: 'SMTP timeout' });

    const priya = await registerUser('Priya', 'priya@example.com');
    const rahul = await registerUser('Rahul', 'rahul@example.com');

    const bookRes = await request(app)
      .post('/api/v1/books')
      .set('Authorization', `Bearer ${priya.token}`)
      .send({
        title: 'Domain-Driven Design',
        author: 'Eric Evans',
        category: 'Technology',
        condition: 'New',
      });

    const reqRes = await request(app)
      .post('/api/v1/requests')
      .set('Authorization', `Bearer ${rahul.token}`)
      .send({ bookId: bookRes.body.data.book._id, requestType: 'borrow' });
    expect(reqRes.status).toBe(201);

    const priyaNotif = await Notification.findOne({
      recipientId: priya.user._id,
      type: 'REQUEST_RECEIVED',
    });
    expect(priyaNotif.emailStatus).toBe('failed');

    emailSpy.mockRestore();
  });

  it('sends password reset link email, resets password, and rejects token reuse', async () => {
    const emailSpy = vi
      .spyOn(emailService, 'sendTransactionalEmail')
      .mockResolvedValue({ sent: true, provider: 'smtp' });

    await registerUser('Priya', 'priya@example.com');
    emailSpy.mockClear();

    const forgotRes = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'priya@example.com' });
    expect(forgotRes.status).toBe(200);
    const resetToken = forgotRes.body.data.testResetToken;
    expect(resetToken).toBeTruthy();

    expect(emailSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        toEmail: 'priya@example.com',
        subject: 'BookMate Password Reset (Valid 15 Minutes)',
        htmlContent: expect.stringContaining(`/reset-password?token=${resetToken}`),
      })
    );

    const resetRes = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: resetToken, newPassword: 'UpdatedPassword@999' });
    expect(resetRes.status).toBe(200);

    // Old password rejected, new password succeeds
    const oldLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'priya@example.com', password: 'Password@123' });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'priya@example.com', password: 'UpdatedPassword@999' });
    expect(newLogin.status).toBe(200);

    // Token cannot be reused
    const reuseRes = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: resetToken, newPassword: 'AnotherPassword@111' });
    expect(reuseRes.status).toBe(400);

    emailSpy.mockRestore();
  });

  it('sends named email notifications for Borrow, Exchange, Accept, Reject, Handover, Initiate Return, and Confirm Return', async () => {
    const emailSpy = vi
      .spyOn(emailService, 'sendTransactionalEmail')
      .mockResolvedValue({ sent: true, provider: 'smtp' });

    const userA = await registerUser('UserA Seeker', 'usera@example.com');
    const userB = await registerUser('UserB Owner', 'userb@example.com');
    const userC = await registerUser('UserC Exchanger', 'userc@example.com');

    const bookBRes = await request(app)
      .post('/api/v1/books')
      .set('Authorization', `Bearer ${userB.token}`)
      .send({
        title: 'Clean Architecture',
        author: 'Robert C. Martin',
        category: 'Technology',
        condition: 'Good',
        listingMode: 'both',
      });
    const bookBId = bookBRes.body.data.book._id;

    const bookCRes = await request(app)
      .post('/api/v1/books')
      .set('Authorization', `Bearer ${userC.token}`)
      .send({
        title: 'Refactoring',
        author: 'Martin Fowler',
        category: 'Technology',
        condition: 'Like New',
        listingMode: 'both',
      });
    const bookCId = bookCRes.body.data.book._id;

    emailSpy.mockClear();

    // Scenario 1a: UserA sends borrow request -> UserB gets email naming UserA & book title
    const borrowReq = await request(app)
      .post('/api/v1/requests')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ bookId: bookBId, requestType: 'borrow' });
    expect(borrowReq.status).toBe(201);
    expect(emailSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({
        toEmail: 'userb@example.com',
        subject: '[BookMate] New Borrowing Request',
        htmlContent: expect.stringContaining('UserA Seeker sent you a borrowing request'),
      })
    );

    // Scenario 1b: UserC sends exchange request -> UserB gets email naming UserC & both books
    const exchangeReq = await request(app)
      .post('/api/v1/requests')
      .set('Authorization', `Bearer ${userC.token}`)
      .send({ bookId: bookBId, requestType: 'exchange', offeredBookId: bookCId });
    expect(exchangeReq.status).toBe(201);
    expect(emailSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({
        toEmail: 'userb@example.com',
        subject: '[BookMate] New Exchange Request',
        htmlContent: expect.stringContaining('UserC Exchanger sent you an exchange request'),
      })
    );

    // Scenario 2a: UserB rejects UserC's request -> UserC gets email naming UserB & book title
    emailSpy.mockClear();
    const rejRes = await request(app)
      .patch(`/api/v1/requests/${exchangeReq.body.data.request._id}/reject`)
      .set('Authorization', `Bearer ${userB.token}`)
      .send({ reason: 'Prefer lending locally first' });
    expect(rejRes.status).toBe(200);
    expect(emailSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        toEmail: 'userc@example.com',
        subject: '[BookMate] Request Rejected',
        htmlContent: expect.stringContaining('UserB Owner rejected your request'),
      })
    );

    // Scenario 2b: UserB accepts UserA's request -> UserA gets email naming UserB & book title
    emailSpy.mockClear();
    const accRes = await request(app)
      .patch(`/api/v1/requests/${borrowReq.body.data.request._id}/accept`)
      .set('Authorization', `Bearer ${userB.token}`)
      .send();
    expect(accRes.status).toBe(200);
    const txnId = accRes.body.data.transaction._id;
    expect(emailSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        toEmail: 'usera@example.com',
        subject: '[BookMate] Request Accepted & Book Reserved',
        htmlContent: expect.stringContaining('UserB Owner accepted your borrow request'),
      })
    );

    // Handover confirmed -> UserA gets email naming UserB & book title
    const borrowerTxnRes = await request(app)
      .get(`/api/v1/transactions/${txnId}`)
      .set('Authorization', `Bearer ${userA.token}`);
    const handoverOtp = borrowerTxnRes.body.data.transaction.myHandoverOtp;

    emailSpy.mockClear();
    const handoverRes = await request(app)
      .patch(`/api/v1/transactions/${txnId}/handover`)
      .set('Authorization', `Bearer ${userB.token}`)
      .send({ otp: handoverOtp });
    expect(handoverRes.status).toBe(200);
    const returnOtp = handoverRes.body.data.transaction.myReturnOtp;
    expect(emailSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        toEmail: 'usera@example.com',
        subject: '[BookMate] Handover Confirmed',
        htmlContent: expect.stringContaining('UserB Owner confirmed handing over'),
      })
    );

    // Return initiated by UserA -> UserB gets email naming UserA & book title
    emailSpy.mockClear();
    const initRetRes = await request(app)
      .patch(`/api/v1/transactions/${txnId}/initiate-return`)
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ otp: returnOtp });
    expect(initRetRes.status).toBe(200);
    expect(emailSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        toEmail: 'userb@example.com',
        subject: '[BookMate] Return Initiated',
        htmlContent: expect.stringContaining('UserA Seeker marked'),
      })
    );

    // Return confirmed by UserB -> UserA gets email naming UserB & book title
    emailSpy.mockClear();
    const confRetRes = await request(app)
      .patch(`/api/v1/transactions/${txnId}/confirm-return`)
      .set('Authorization', `Bearer ${userB.token}`)
      .send();
    expect(confRetRes.status).toBe(200);
    expect(emailSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        toEmail: 'usera@example.com',
        subject: '[BookMate] Return Confirmed',
        htmlContent: expect.stringContaining('UserB Owner confirmed receiving'),
      })
    );

    emailSpy.mockRestore();
  });

  it('validates and submits contact form messages via /api/v1/support/contact', async () => {
    const emailSpy = vi
      .spyOn(emailService, 'sendTransactionalEmail')
      .mockResolvedValue({ sent: true, provider: 'smtp' });

    const invalidRes = await request(app).post('/api/v1/support/contact').send({
      name: 'R',
      email: 'not-an-email',
      subject: 'Hi',
      message: 'short',
    });
    expect(invalidRes.status).toBe(400);

    const okRes = await request(app).post('/api/v1/support/contact').send({
      name: 'Rahul Reader',
      email: 'rahul@example.com',
      topic: 'General Question',
      subject: 'Question about local PIN matching',
      message: 'How can I update my city and PIN code to discover more books nearby?',
    });
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.deliveredByEmail).toBe(true);
    expect(emailSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: '[BookMate General Question] Question about local PIN matching',
      })
    );

    emailSpy.mockRestore();
  });
});
