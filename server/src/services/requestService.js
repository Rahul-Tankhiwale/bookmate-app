import mongoose from 'mongoose';
import { Book } from '../models/Book.js';
import { BorrowTransaction, RESERVATION_EXPIRY_HOURS } from '../models/BorrowTransaction.js';
import { Request } from '../models/Request.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { createNotificationSafe } from './notificationService.js';
import {
  expireStaleReservations,
  generateFourDigitOtp,
  sanitizeTransactionForRole,
} from './transactionService.js';

export async function createRequest(requesterId, payload) {
  await expireStaleReservations();

  // 1. Idempotency check for safe network retries
  if (payload.idempotencyKey) {
    const existingByKey = await Request.findOne({
      requesterId,
      idempotencyKey: payload.idempotencyKey,
    });
    if (existingByKey) {
      return { request: existingByKey, idempotentHit: true };
    }
  }

  const requester = await User.findById(requesterId);
  if (!requester || requester.accountStatus !== 'active') {
    throw new AppError(403, 'Active account required', 'ACCOUNT_INACTIVE');
  }

  const book = await Book.findById(payload.bookId);
  if (!book) {
    throw new AppError(404, 'Book not found', 'BOOK_NOT_FOUND');
  }

  if (book.ownerId.toString() === requesterId) {
    throw new AppError(400, 'You cannot request your own book', 'SELF_REQUEST_NOT_ALLOWED');
  }

  if (book.status !== 'Available') {
    throw new AppError(
      409,
      `Book is currently ${book.status} and cannot be requested`,
      'BOOK_NOT_AVAILABLE'
    );
  }

  if (payload.requestType === 'borrow' && book.listingMode === 'exchange') {
    throw new AppError(400, 'This book is listed for exchange only', 'MODE_NOT_SUPPORTED');
  }
  if (payload.requestType === 'exchange' && book.listingMode === 'borrow') {
    throw new AppError(400, 'This book is listed for borrowing only', 'MODE_NOT_SUPPORTED');
  }

  let offeredBook = null;
  if (payload.requestType === 'exchange') {
    if (payload.offeredBookId === payload.bookId) {
      throw new AppError(400, 'Offered book cannot be the same as target book', 'INVALID_EXCHANGE');
    }
    offeredBook = await Book.findById(payload.offeredBookId);
    if (!offeredBook) {
      throw new AppError(404, 'Offered book not found', 'OFFERED_BOOK_NOT_FOUND');
    }
    if (offeredBook.ownerId.toString() !== requesterId) {
      throw new AppError(403, 'You can only offer your own book for exchange', 'FORBIDDEN');
    }
    if (offeredBook.status !== 'Available') {
      throw new AppError(
        409,
        'Your offered book must be Available to propose an exchange',
        'OFFERED_BOOK_UNAVAILABLE'
      );
    }
  }

  let requestDoc;
  try {
    requestDoc = await Request.create({
      bookId: book._id,
      ownerId: book.ownerId,
      requesterId,
      requestType: payload.requestType,
      offeredBookId: offeredBook ? offeredBook._id : null,
      message: payload.message || '',
      requestedDurationDays: payload.requestedDurationDays || book.borrowDurationDays || 14,
      idempotencyKey: payload.idempotencyKey || null,
      status: 'Pending',
    });
  } catch (err) {
    if (err.code === 11000) {
      // Handle concurrent idempotency collision gracefully
      if (payload.idempotencyKey) {
        const retryDoc = await Request.findOne({
          requesterId,
          idempotencyKey: payload.idempotencyKey,
        });
        if (retryDoc) {
          return { request: retryDoc, idempotentHit: true };
        }
      }
      throw new AppError(
        409,
        'You already have an active request for this book',
        'DUPLICATE_ACTIVE_REQUEST'
      );
    }
    throw err;
  }

  await createNotificationSafe({
    recipientId: book.ownerId,
    actorId: requesterId,
    type: payload.requestType === 'exchange' ? 'EXCHANGE_RECEIVED' : 'REQUEST_RECEIVED',
    title:
      payload.requestType === 'exchange' ? 'New Exchange Request' : 'New Borrowing Request',
    message:
      payload.requestType === 'exchange' && offeredBook
        ? `${requester.fullName} sent you an exchange request for "${book.title}", offering "${offeredBook.title}".`
        : `${requester.fullName} sent you a borrowing request for "${book.title}" (${requestDoc.requestedDurationDays} days).`,
    relatedEntity: { entityType: 'Request', entityId: requestDoc._id },
  });

  return { request: requestDoc, idempotentHit: false };
}

export async function getSentRequests(requesterId, { status, type, page = 1, limit = 12 }) {
  const filter = { requesterId };
  if (status) filter.status = status;
  if (type) filter.requestType = type;

  const skip = (page - 1) * limit;
  const [rawItems, total] = await Promise.all([
    Request.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('bookId', 'title author coverImage condition approximateArea status')
      .populate('offeredBookId', 'title author coverImage condition status')
      .populate('ownerId', 'fullName whatsappNumber')
      .lean(),
    Request.countDocuments(filter),
  ]);

  // Option A Privacy: Only reveal owner's WhatsApp number to seeker AFTER request is Accepted
  const items = rawItems.map((item) => {
    if (item.ownerId && item.status !== 'Accepted') {
      const { whatsappNumber: _hidden, ...safeOwner } = item.ownerId;
      return { ...item, ownerId: safeOwner };
    }
    return item;
  });

  return {
    items,
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function getIncomingRequests(ownerId, { bookId, status, type, page = 1, limit = 12 }) {
  const filter = { ownerId };
  if (bookId) filter.bookId = bookId;
  if (status) filter.status = status;
  if (type) filter.requestType = type;

  const skip = (page - 1) * limit;
  const [rawItems, total] = await Promise.all([
    Request.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('bookId', 'title author coverImage condition status')
      .populate('offeredBookId', 'title author coverImage condition status')
      .populate('requesterId', 'fullName whatsappNumber location.city location.state')
      .lean(),
    Request.countDocuments(filter),
  ]);

  // Option A Privacy: Owner can message requester on WhatsApp while Pending or Accepted
  const items = rawItems.map((item) => {
    if (item.requesterId && !['Pending', 'Accepted'].includes(item.status)) {
      const { whatsappNumber: _hidden, ...safeRequester } = item.requesterId;
      return { ...item, requesterId: safeRequester };
    }
    return item;
  });

  return {
    items,
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

/**
 * Atomically approves a Pending request inside a MongoDB ACID transaction:
 * 1) Reserves target book (Available -> Reserved)
 * 2) If exchange, reserves offeredBookId (Available -> Reserved)
 * 3) Marks request Accepted
 * 4) Rejects all competing Pending requests on target (and offered) book
 * 5) Creates BorrowTransaction (Reserved, 72h expiry)
 */
export async function acceptRequest(ownerId, requestId) {
  await expireStaleReservations();

  const preCheck = await Request.findById(requestId);
  if (!preCheck) {
    throw new AppError(404, 'Request not found', 'REQUEST_NOT_FOUND');
  }
  if (preCheck.ownerId.toString() !== ownerId) {
    throw new AppError(403, 'You are not authorized to accept this request', 'FORBIDDEN');
  }

  const session = await mongoose.startSession();
  let acceptedRequest;
  let transactionDoc;
  let acceptedBookTitle = 'your requested book';
  let closedCompetingRequests = [];

  try {
    await session.withTransaction(async () => {
      const now = new Date();
      closedCompetingRequests = [];

      const reqInTxn = await Request.findOne({ _id: requestId, ownerId }).session(session);
      if (!reqInTxn || reqInTxn.status !== 'Pending') {
        throw new AppError(
          409,
          'This request has already been processed or cancelled',
          'REQUEST_NOT_PENDING'
        );
      }

      // Atomic conditional reserve on target book
      const reservedBook = await Book.findOneAndUpdate(
        { _id: reqInTxn.bookId, ownerId, status: 'Available' },
        { $set: { status: 'Reserved' } },
        { new: true, session }
      );
      if (!reservedBook) {
        throw new AppError(
          409,
          'This book is no longer available to reserve',
          'BOOK_ALREADY_RESERVED'
        );
      }
      acceptedBookTitle = reservedBook.title;

      // If exchange, atomically reserve offered book too
      if (reqInTxn.requestType === 'exchange' && reqInTxn.offeredBookId) {
        const reservedOffered = await Book.findOneAndUpdate(
          {
            _id: reqInTxn.offeredBookId,
            ownerId: reqInTxn.requesterId,
            status: 'Available',
          },
          { $set: { status: 'Reserved' } },
          { new: true, session }
        );
        if (!reservedOffered) {
          throw new AppError(
            409,
            'The offered exchange book is no longer available',
            'OFFERED_BOOK_UNAVAILABLE'
          );
        }
      }

      acceptedRequest = await Request.findOneAndUpdate(
        { _id: requestId, ownerId, status: 'Pending' },
        {
          $set: {
            status: 'Accepted',
            respondedAt: now,
            closureReason: 'Accepted by owner',
          },
        },
        { new: true, session }
      );

      if (!acceptedRequest) {
        throw new AppError(409, 'Request could not be accepted', 'REQUEST_CONFLICT');
      }

      // Find and reject competing pending requests for this book (and offered book if exchange)
      const competitorFilter = {
        _id: { $ne: acceptedRequest._id },
        status: 'Pending',
        $or: [{ bookId: acceptedRequest.bookId }, { offeredBookId: acceptedRequest.bookId }],
      };
      if (acceptedRequest.offeredBookId) {
        competitorFilter.$or.push(
          { bookId: acceptedRequest.offeredBookId },
          { offeredBookId: acceptedRequest.offeredBookId }
        );
      }

      closedCompetingRequests = await Request.find(competitorFilter)
        .select('_id requesterId bookId')
        .session(session)
        .lean();

      if (closedCompetingRequests.length > 0) {
        await Request.updateMany(
          { _id: { $in: closedCompetingRequests.map((r) => r._id) }, status: 'Pending' },
          {
            $set: {
              status: 'Rejected',
              isActive: false,
              respondedAt: now,
              closureReason: 'Book reserved for another requester',
            },
          },
          { session }
        );
      }

      const expiresAt = new Date(now.getTime() + RESERVATION_EXPIRY_HOURS * 60 * 60 * 1000);
      const [createdTxn] = await BorrowTransaction.create(
        [
          {
            requestId: acceptedRequest._id,
            bookId: acceptedRequest.bookId,
            offeredBookId: acceptedRequest.offeredBookId,
            ownerId: acceptedRequest.ownerId,
            borrowerId: acceptedRequest.requesterId,
            transactionType: acceptedRequest.requestType,
            requestedDurationDays: acceptedRequest.requestedDurationDays,
            status: 'Reserved',
            reservationExpiresAt: expiresAt,
            handoverOtp: generateFourDigitOtp(),
          },
        ],
        { session }
      );
      transactionDoc = createdTxn;
    });
  } catch (err) {
    if (err.code === 11000) {
      throw new AppError(
        409,
        'This book has already been reserved by another concurrent action',
        'BOOK_ALREADY_RESERVED'
      );
    }
    throw err;
  } finally {
    await session.endSession();
  }

  const ownerDoc = await User.findById(ownerId).select('fullName').lean();
  const ownerName = ownerDoc?.fullName || 'The book owner';

  // Post-commit best-effort notifications
  await createNotificationSafe({
    recipientId: acceptedRequest.requesterId,
    actorId: ownerId,
    type: 'REQUEST_ACCEPTED',
    title: 'Request Accepted & Book Reserved',
    message: `${ownerName} accepted your ${acceptedRequest.requestType} request for "${acceptedBookTitle}". Coordinate handover within 72 hours using the 4-digit Handover Code on your Transactions page.`,
    relatedEntity: { entityType: 'BorrowTransaction', entityId: transactionDoc._id },
  });

  await Promise.all(
    closedCompetingRequests.map((comp) =>
      createNotificationSafe({
        recipientId: comp.requesterId,
        actorId: ownerId,
        type: 'REQUEST_REJECTED',
        title: 'Book No Longer Available',
        message: `${ownerName} reserved "${acceptedBookTitle}" for another requester, so your request was closed.`,
        relatedEntity: { entityType: 'Request', entityId: comp._id },
      })
    )
  );

  return {
    request: acceptedRequest,
    transaction: sanitizeTransactionForRole(transactionDoc, ownerId),
    closedCompetingRequests: closedCompetingRequests.length,
  };
}

export async function rejectRequest(ownerId, requestId, reason = 'Declined by owner') {
  const existing = await Request.findById(requestId);
  if (!existing) {
    throw new AppError(404, 'Request not found', 'REQUEST_NOT_FOUND');
  }
  if (existing.ownerId.toString() !== ownerId) {
    throw new AppError(403, 'You are not authorized to reject this request', 'FORBIDDEN');
  }

  const updated = await Request.findOneAndUpdate(
    { _id: requestId, ownerId, status: 'Pending' },
    {
      $set: {
        status: 'Rejected',
        isActive: false,
        respondedAt: new Date(),
        closureReason: reason || 'Declined by owner',
      },
    },
    { new: true }
  );

  if (!updated) {
    throw new AppError(409, 'Request is no longer Pending', 'REQUEST_NOT_PENDING');
  }

  const [ownerDoc, bookDoc] = await Promise.all([
    User.findById(ownerId).select('fullName').lean(),
    Book.findById(updated.bookId).select('title').lean(),
  ]);
  const ownerName = ownerDoc?.fullName || 'The book owner';
  const bookTitle = bookDoc?.title || 'the requested book';

  await createNotificationSafe({
    recipientId: updated.requesterId,
    actorId: ownerId,
    type: 'REQUEST_REJECTED',
    title: 'Request Rejected',
    message: `${ownerName} rejected your request for "${bookTitle}" (${updated.closureReason}).`,
    relatedEntity: { entityType: 'Request', entityId: updated._id },
  });

  return updated;
}

export async function cancelRequest(requesterId, requestId, reason = 'Cancelled by requester') {
  const existing = await Request.findById(requestId);
  if (!existing) {
    throw new AppError(404, 'Request not found', 'REQUEST_NOT_FOUND');
  }
  if (existing.requesterId.toString() !== requesterId) {
    throw new AppError(403, 'You are not authorized to cancel this request', 'FORBIDDEN');
  }

  if (existing.status === 'Pending') {
    const updated = await Request.findOneAndUpdate(
      { _id: requestId, requesterId, status: 'Pending' },
      {
        $set: {
          status: 'Cancelled',
          isActive: false,
          respondedAt: new Date(),
          closureReason: reason || 'Cancelled by requester',
        },
      },
      { new: true }
    );
    if (!updated) {
      throw new AppError(409, 'Request state changed concurrently', 'REQUEST_CONFLICT');
    }

    const [requesterDoc, bookDoc] = await Promise.all([
      User.findById(requesterId).select('fullName').lean(),
      Book.findById(updated.bookId).select('title').lean(),
    ]);
    const requesterName = requesterDoc?.fullName || 'A reader';
    const bookTitle = bookDoc?.title || 'your book';

    await createNotificationSafe({
      recipientId: updated.ownerId,
      actorId: requesterId,
      type: 'REQUEST_CANCELLED',
      title: 'Request Cancelled',
      message: `${requesterName} cancelled their pending request for "${bookTitle}".`,
      relatedEntity: { entityType: 'Request', entityId: updated._id },
    });

    return updated;
  }

  if (existing.status === 'Accepted') {
    const session = await mongoose.startSession();
    let updatedReq;
    try {
      await session.withTransaction(async () => {
        const txn = await BorrowTransaction.findOneAndUpdate(
          { requestId, status: 'Reserved' },
          { $set: { status: 'Cancelled', isActive: false } },
          { new: true, session }
        );
        if (!txn) {
          throw new AppError(
            409,
            'Cannot cancel request after the book has already been handed over',
            'ALREADY_HANDED_OVER'
          );
        }

        updatedReq = await Request.findOneAndUpdate(
          { _id: requestId, requesterId, status: 'Accepted' },
          {
            $set: {
              status: 'Cancelled',
              isActive: false,
              respondedAt: new Date(),
              closureReason: reason || 'Cancelled before handover',
            },
          },
          { new: true, session }
        );

        await Book.findByIdAndUpdate(txn.bookId, { $set: { status: 'Available' } }, { session });
        if (txn.offeredBookId) {
          await Book.findByIdAndUpdate(
            txn.offeredBookId,
            { $set: { status: 'Available' } },
            { session }
          );
        }
      });
    } finally {
      await session.endSession();
    }

    const [requesterDoc, bookDoc] = await Promise.all([
      User.findById(requesterId).select('fullName').lean(),
      Book.findById(updatedReq.bookId).select('title').lean(),
    ]);
    const requesterName = requesterDoc?.fullName || 'The requester';
    const bookTitle = bookDoc?.title || 'your book';

    await createNotificationSafe({
      recipientId: updatedReq.ownerId,
      actorId: requesterId,
      type: 'REQUEST_CANCELLED',
      title: 'Reservation Cancelled',
      message: `${requesterName} cancelled their reservation for "${bookTitle}". Your book is Available again.`,
      relatedEntity: { entityType: 'Request', entityId: updatedReq._id },
    });

    return updatedReq;
  }

  throw new AppError(409, `Cannot cancel a request with status ${existing.status}`, 'INVALID_STATE');
}
