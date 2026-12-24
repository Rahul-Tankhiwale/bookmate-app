import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { Book } from '../models/Book.js';
import { ACTIVE_TRANSACTION_STATUSES, BorrowTransaction } from '../models/BorrowTransaction.js';
import { Notification } from '../models/Notification.js';
import { Request } from '../models/Request.js';
import { Review } from '../models/Review.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { createNotificationSafe } from './notificationService.js';

const MAX_OTP_ATTEMPTS = 5;
const OTP_LOCKOUT_MINUTES = 15;

export function generateFourDigitOtp() {
  return String(crypto.randomInt(1000, 10000));
}

function isMatchingOtp(expected, provided) {
  const cleanExpected = String(expected || '').trim();
  const cleanProvided = String(provided || '').trim();
  if (!/^\d{4}$/.test(cleanExpected) || !/^\d{4}$/.test(cleanProvided)) {
    return false;
  }
  return crypto.timingSafeEqual(Buffer.from(cleanExpected), Buffer.from(cleanProvided));
}

async function verifyTransactionOtpOrLock({
  transactionId,
  attemptsField,
  lockedUntilField,
  expectedOtp,
  providedOtp,
  lockedUntil,
  codeLabel,
  invalidCode,
  invalidMessage,
}) {
  if (!expectedOtp) return;

  const now = new Date();
  if (lockedUntil && new Date(lockedUntil) > now) {
    throw new AppError(
      429,
      `Too many incorrect ${codeLabel} attempts. Please wait ${OTP_LOCKOUT_MINUTES} minutes before trying again.`,
      'OTP_LOCKED'
    );
  }

  if (isMatchingOtp(expectedOtp, providedOtp)) {
    return;
  }

  const incremented = await BorrowTransaction.findByIdAndUpdate(
    transactionId,
    { $inc: { [attemptsField]: 1 } },
    { new: true }
  ).lean();

  const currentAttempts = incremented?.[attemptsField] || 1;
  if (currentAttempts >= MAX_OTP_ATTEMPTS) {
    await BorrowTransaction.findByIdAndUpdate(transactionId, {
      $set: {
        [lockedUntilField]: new Date(Date.now() + OTP_LOCKOUT_MINUTES * 60 * 1000),
        [attemptsField]: 0,
      },
    });
    throw new AppError(
      429,
      `Too many incorrect ${codeLabel} attempts (${MAX_OTP_ATTEMPTS}/${MAX_OTP_ATTEMPTS}). Temporarily locked for ${OTP_LOCKOUT_MINUTES} minutes.`,
      'OTP_LOCKED'
    );
  }

  const remaining = MAX_OTP_ATTEMPTS - currentAttempts;
  throw new AppError(
    400,
    `${invalidMessage} (${remaining} attempt${remaining === 1 ? '' : 's'} remaining before temporary lockout.)`,
    invalidCode
  );
}

export function sanitizeTransactionForRole(txnDoc, viewerId) {
  const raw = typeof txnDoc?.toObject === 'function' ? txnDoc.toObject() : { ...txnDoc };
  const ownerStr = raw.ownerId?._id?.toString() || raw.ownerId?.toString();
  const viewerRole = ownerStr === viewerId ? 'owner' : 'borrower';

  const {
    handoverOtp,
    returnOtp,
    handoverOtpAttempts: _ha,
    handoverOtpLockedUntil: _hl,
    returnOtpAttempts: _ra,
    returnOtpLockedUntil: _rl,
    ...safe
  } = raw;

  return {
    ...safe,
    viewerRole,
    requiresHandoverOtp: Boolean(handoverOtp) && safe.status === 'Reserved',
    myHandoverOtp: viewerRole === 'borrower' && safe.status === 'Reserved' ? handoverOtp || null : null,
    requiresReturnOtp: Boolean(returnOtp) && safe.status === 'Borrowed',
    myReturnOtp:
      viewerRole === 'owner' && ['Borrowed', 'ReturnPending'].includes(safe.status)
        ? returnOtp || null
        : null,
    returnOtpVerified: Boolean(safe.returnOtpVerifiedAt),
  };
}

/**
 * Lazily expires any Reserved transactions past their 72-hour handover deadline.
 * Safe for concurrent calls via conditional `status: 'Reserved'` filter inside ACID txns.
 */
export async function expireStaleReservations() {
  const now = new Date();
  const staleList = await BorrowTransaction.find({
    status: 'Reserved',
    reservationExpiresAt: { $lte: now },
  })
    .select('_id')
    .limit(20)
    .lean();

  for (const item of staleList) {
    const session = await mongoose.startSession();
    let expiredDoc = null;
    try {
      await session.withTransaction(async () => {
        const txn = await BorrowTransaction.findOneAndUpdate(
          {
            _id: item._id,
            status: 'Reserved',
            reservationExpiresAt: { $lte: now },
          },
          { $set: { status: 'Expired', isActive: false } },
          { new: true, session }
        );
        if (!txn) return;

        await Book.findOneAndUpdate(
          { _id: txn.bookId, status: 'Reserved' },
          { $set: { status: 'Available' } },
          { session }
        );

        if (txn.offeredBookId) {
          await Book.findOneAndUpdate(
            { _id: txn.offeredBookId, status: 'Reserved' },
            { $set: { status: 'Available' } },
            { session }
          );
        }

        await Request.findOneAndUpdate(
          { _id: txn.requestId, status: 'Accepted' },
          {
            $set: {
              status: 'Cancelled',
              isActive: false,
              respondedAt: now,
              closureReason: 'Reservation expired after 72 hours without handover',
            },
          },
          { session }
        );

        expiredDoc = txn;
      });
    } catch (err) {
      console.warn('Lazy reservation expiry warning:', err.message);
    } finally {
      await session.endSession();
    }

    if (expiredDoc) {
      await Promise.all([
        createNotificationSafe({
          recipientId: expiredDoc.ownerId,
          type: 'RESERVATION_EXPIRED',
          title: 'Reservation Expired',
          message: 'A 72-hour book reservation expired without handover. Your book is Available again.',
          relatedEntity: { entityType: 'BorrowTransaction', entityId: expiredDoc._id },
        }),
        createNotificationSafe({
          recipientId: expiredDoc.borrowerId,
          type: 'RESERVATION_EXPIRED',
          title: 'Reservation Expired',
          message: 'Your 72-hour reservation expired because handover was not confirmed in time.',
          relatedEntity: { entityType: 'BorrowTransaction', entityId: expiredDoc._id },
        }),
      ]);
    }
  }
}

function enrichTransaction(txn, viewerId) {
  const now = new Date();
  const safe = sanitizeTransactionForRole(txn, viewerId);
  const isOverdue =
    ['Borrowed', 'ReturnPending'].includes(safe.status) &&
    safe.dueDate &&
    new Date(safe.dueDate) < now;

  return {
    ...safe,
    isOverdue: Boolean(isOverdue),
  };
}

export async function getTransactions(userId, { role = 'all', status, page = 1, limit = 12 }) {
  await expireStaleReservations();

  const filter = {};
  if (role === 'owner') {
    filter.ownerId = userId;
  } else if (role === 'borrower') {
    filter.borrowerId = userId;
  } else {
    filter.$or = [{ ownerId: userId }, { borrowerId: userId }];
  }

  if (status === 'active') {
    filter.status = { $in: ACTIVE_TRANSACTION_STATUSES };
  } else if (status === 'history') {
    filter.status = { $in: ['Completed', 'Cancelled', 'Expired', 'Disputed'] };
  } else if (status) {
    filter.status = status;
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    BorrowTransaction.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('bookId', 'title author coverImage condition approximateArea status')
      .populate('offeredBookId', 'title author coverImage condition status')
      .populate('ownerId', 'fullName email phone whatsappNumber')
      .populate('borrowerId', 'fullName email phone whatsappNumber')
      .lean(),
    BorrowTransaction.countDocuments(filter),
  ]);

  const enriched = items.map((t) => enrichTransaction(t, userId));

  if (enriched.length > 0) {
    const existingReviews = await Review.find({
      transactionId: { $in: enriched.map((t) => t._id) },
      reviewerId: userId,
    }).lean();
    const reviewMap = new Map(existingReviews.map((r) => [r.transactionId.toString(), r]));
    for (const t of enriched) {
      t.myReview = reviewMap.get(t._id.toString()) || null;
    }
  }

  // Send one-time overdue return reminder (in-app + email) without auto-completing return
  for (const t of enriched) {
    if (t.isOverdue && t.status === 'Borrowed' && t.borrowerId?._id) {
      const alreadySent = await Notification.exists({
        recipientId: t.borrowerId._id,
        type: 'RETURN_REMINDER',
        'relatedEntity.entityId': t._id,
      });
      if (!alreadySent) {
        await createNotificationSafe({
          recipientId: t.borrowerId._id,
          actorId: t.ownerId?._id || null,
          type: 'RETURN_REMINDER',
          title: 'Book Return Overdue Reminder',
          message: `"${t.bookId?.title || 'Your borrowed book'}" was due on ${new Date(
            t.dueDate
          ).toDateString()}. Please coordinate its return with the owner.`,
          relatedEntity: { entityType: 'BorrowTransaction', entityId: t._id },
        });
      }
    }
  }

  return {
    items: enriched,
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function getTransactionById(userId, transactionId) {
  await expireStaleReservations();

  const txn = await BorrowTransaction.findById(transactionId)
    .populate('bookId', 'title author coverImage condition approximateArea status')
    .populate('offeredBookId', 'title author coverImage condition status')
    .populate('ownerId', 'fullName email phone whatsappNumber')
    .populate('borrowerId', 'fullName email phone whatsappNumber')
    .lean();

  if (!txn) {
    throw new AppError(404, 'Transaction not found', 'TRANSACTION_NOT_FOUND');
  }

  const isParticipant =
    txn.ownerId._id.toString() === userId || txn.borrowerId._id.toString() === userId;
  if (!isParticipant) {
    throw new AppError(403, 'Not authorized to view this transaction', 'FORBIDDEN');
  }

  const myReview = await Review.findOne({ transactionId, reviewerId: userId }).lean();
  return {
    ...enrichTransaction(txn, userId),
    myReview: myReview || null,
  };
}

export async function confirmHandover(ownerId, transactionId, otp = '') {
  await expireStaleReservations();

  const existing = await BorrowTransaction.findById(transactionId);
  if (!existing) {
    throw new AppError(404, 'Transaction not found', 'TRANSACTION_NOT_FOUND');
  }
  if (existing.ownerId.toString() !== ownerId) {
    throw new AppError(403, 'Only the book owner can confirm handover', 'FORBIDDEN');
  }
  if (existing.status !== 'Reserved' || existing.reservationExpiresAt <= new Date()) {
    throw new AppError(
      409,
      'Reservation is not active or has already expired',
      'INVALID_HANDOVER_STATE'
    );
  }
  await verifyTransactionOtpOrLock({
    transactionId,
    attemptsField: 'handoverOtpAttempts',
    lockedUntilField: 'handoverOtpLockedUntil',
    expectedOtp: existing.handoverOtp,
    providedOtp: otp,
    lockedUntil: existing.handoverOtpLockedUntil,
    codeLabel: 'Handover Code',
    invalidCode: 'INVALID_HANDOVER_OTP',
    invalidMessage: 'Invalid 4-digit Handover Code. Ask the borrower to show the code on their screen.',
  });

  const now = new Date();
  const dueDate = new Date(
    now.getTime() + (existing.requestedDurationDays || 14) * 24 * 60 * 60 * 1000
  );
  const generatedReturnOtp = generateFourDigitOtp();

  const session = await mongoose.startSession();
  let updatedTxn;
  try {
    await session.withTransaction(async () => {
      updatedTxn = await BorrowTransaction.findOneAndUpdate(
        {
          _id: transactionId,
          ownerId,
          status: 'Reserved',
          reservationExpiresAt: { $gt: now },
        },
        {
          $set: {
            status: 'Borrowed',
            handoverConfirmedByOwner: true,
            handoverConfirmedByBorrower: true,
            handoverAt: now,
            dueDate,
            returnOtp: generatedReturnOtp,
            handoverOtpAttempts: 0,
            handoverOtpLockedUntil: null,
          },
        },
        { new: true, session }
      );

      if (!updatedTxn) {
        throw new AppError(
          409,
          'Reservation is not active or has already expired',
          'INVALID_HANDOVER_STATE'
        );
      }

      await Book.findByIdAndUpdate(
        updatedTxn.bookId,
        { $set: { status: 'Borrowed' } },
        { session }
      );

      if (updatedTxn.offeredBookId) {
        await Book.findByIdAndUpdate(
          updatedTxn.offeredBookId,
          { $set: { status: 'Borrowed' } },
          { session }
        );
      }
    });
  } finally {
    await session.endSession();
  }

  const [ownerDoc, bookDoc] = await Promise.all([
    User.findById(ownerId).select('fullName').lean(),
    Book.findById(updatedTxn.bookId).select('title').lean(),
  ]);
  const ownerName = ownerDoc?.fullName || 'The owner';
  const bookTitle = bookDoc?.title || 'the book';

  await createNotificationSafe({
    recipientId: updatedTxn.borrowerId,
    actorId: ownerId,
    type: 'BOOK_HANDED_OVER',
    title: 'Handover Confirmed',
    message: `${ownerName} confirmed handing over "${bookTitle}". Due date is ${dueDate.toDateString()}.`,
    relatedEntity: { entityType: 'BorrowTransaction', entityId: updatedTxn._id },
  });

  return sanitizeTransactionForRole(updatedTxn, ownerId);
}

export async function initiateReturn(borrowerId, transactionId, returnNotes = '', otp = '') {
  const existing = await BorrowTransaction.findById(transactionId);
  if (!existing) {
    throw new AppError(404, 'Transaction not found', 'TRANSACTION_NOT_FOUND');
  }
  if (existing.borrowerId.toString() !== borrowerId) {
    throw new AppError(403, 'Only the borrower can initiate return', 'FORBIDDEN');
  }
  if (existing.status !== 'Borrowed') {
    throw new AppError(
      409,
      'Book must be in Borrowed status before marking returned',
      'INVALID_RETURN_STATE'
    );
  }
  await verifyTransactionOtpOrLock({
    transactionId,
    attemptsField: 'returnOtpAttempts',
    lockedUntilField: 'returnOtpLockedUntil',
    expectedOtp: existing.returnOtp,
    providedOtp: otp,
    lockedUntil: existing.returnOtpLockedUntil,
    codeLabel: 'Return Code',
    invalidCode: 'INVALID_RETURN_OTP',
    invalidMessage: 'Invalid 4-digit Return Code. Ask the book owner to show the Return Code on their screen.',
  });

  const now = new Date();
  const updated = await BorrowTransaction.findOneAndUpdate(
    { _id: transactionId, borrowerId, status: 'Borrowed' },
    {
      $set: {
        status: 'ReturnPending',
        borrowerMarkedReturnedAt: now,
        returnOtpVerifiedAt: existing.returnOtp ? now : null,
        returnNotes,
        returnOtpAttempts: 0,
        returnOtpLockedUntil: null,
      },
    },
    { new: true }
  );

  if (!updated) {
    throw new AppError(
      409,
      'Book must be in Borrowed status before marking returned',
      'INVALID_RETURN_STATE'
    );
  }

  const [borrowerDoc, bookDoc] = await Promise.all([
    User.findById(borrowerId).select('fullName').lean(),
    Book.findById(updated.bookId).select('title').lean(),
  ]);
  const borrowerName = borrowerDoc?.fullName || 'The borrower';
  const bookTitle = bookDoc?.title || 'your book';

  await createNotificationSafe({
    recipientId: updated.ownerId,
    actorId: borrowerId,
    type: 'RETURN_INITIATED',
    title: 'Return Initiated',
    message: `${borrowerName} marked "${bookTitle}" as returned. Please inspect and confirm receipt.`,
    relatedEntity: { entityType: 'BorrowTransaction', entityId: updated._id },
  });

  return sanitizeTransactionForRole(updated, borrowerId);
}

export async function confirmReturn(ownerId, transactionId, returnNotes = '') {
  const existing = await BorrowTransaction.findById(transactionId);
  if (!existing) {
    throw new AppError(404, 'Transaction not found', 'TRANSACTION_NOT_FOUND');
  }
  if (existing.ownerId.toString() !== ownerId) {
    throw new AppError(403, 'Only the owner can confirm book return', 'FORBIDDEN');
  }

  const now = new Date();
  const session = await mongoose.startSession();
  let updatedTxn;

  try {
    await session.withTransaction(async () => {
      updatedTxn = await BorrowTransaction.findOneAndUpdate(
        {
          _id: transactionId,
          ownerId,
          status: { $in: ['Borrowed', 'ReturnPending'] },
        },
        {
          $set: {
            status: 'Completed',
            isActive: false,
            ownerConfirmedReturnAt: now,
            returnedAt: now,
            ...(returnNotes ? { returnNotes } : {}),
          },
        },
        { new: true, session }
      );

      if (!updatedTxn) {
        throw new AppError(
          409,
          'Cannot confirm return unless the book has been handed over (Borrowed)',
          'RETURN_BEFORE_HANDOVER'
        );
      }

      await Book.findByIdAndUpdate(
        updatedTxn.bookId,
        { $set: { status: 'Available' } },
        { session }
      );

      if (updatedTxn.offeredBookId) {
        await Book.findByIdAndUpdate(
          updatedTxn.offeredBookId,
          { $set: { status: 'Available' } },
          { session }
        );
      }

      await Request.findByIdAndUpdate(
        updatedTxn.requestId,
        { $set: { status: 'Completed', isActive: false } },
        { session }
      );

      await User.findByIdAndUpdate(
        updatedTxn.ownerId,
        { $inc: { 'trustStats.completedShares': 1 } },
        { session }
      );

      if (updatedTxn.transactionType === 'exchange') {
        await User.findByIdAndUpdate(
          updatedTxn.borrowerId,
          { $inc: { 'trustStats.completedShares': 1 } },
          { session }
        );
      }
    });
  } finally {
    await session.endSession();
  }

  const [ownerDoc, bookDoc] = await Promise.all([
    User.findById(ownerId).select('fullName').lean(),
    Book.findById(updatedTxn.bookId).select('title').lean(),
  ]);
  const ownerName = ownerDoc?.fullName || 'The owner';
  const bookTitle = bookDoc?.title || 'the book';

  await createNotificationSafe({
    recipientId: updatedTxn.borrowerId,
    actorId: ownerId,
    type: 'BOOK_RETURNED',
    title: 'Return Confirmed',
    message: `${ownerName} confirmed receiving "${bookTitle}" back. Transaction completed!`,
    relatedEntity: { entityType: 'BorrowTransaction', entityId: updatedTxn._id },
  });

  return sanitizeTransactionForRole(updatedTxn, ownerId);
}

export async function cancelReservation(userId, transactionId, reason = 'Cancelled before handover') {
  const existing = await BorrowTransaction.findById(transactionId);
  if (!existing) {
    throw new AppError(404, 'Transaction not found', 'TRANSACTION_NOT_FOUND');
  }

  const isOwner = existing.ownerId.toString() === userId;
  const isBorrower = existing.borrowerId.toString() === userId;
  if (!isOwner && !isBorrower) {
    throw new AppError(403, 'Not authorized to cancel this reservation', 'FORBIDDEN');
  }

  const session = await mongoose.startSession();
  let updatedTxn;
  try {
    await session.withTransaction(async () => {
      updatedTxn = await BorrowTransaction.findOneAndUpdate(
        { _id: transactionId, status: 'Reserved' },
        { $set: { status: 'Cancelled', isActive: false } },
        { new: true, session }
      );

      if (!updatedTxn) {
        throw new AppError(
          409,
          'Only Reserved transactions before handover can be cancelled',
          'CANNOT_CANCEL_AFTER_HANDOVER'
        );
      }

      await Book.findByIdAndUpdate(
        updatedTxn.bookId,
        { $set: { status: 'Available' } },
        { session }
      );

      if (updatedTxn.offeredBookId) {
        await Book.findByIdAndUpdate(
          updatedTxn.offeredBookId,
          { $set: { status: 'Available' } },
          { session }
        );
      }

      await Request.findByIdAndUpdate(
        updatedTxn.requestId,
        {
          $set: {
            status: 'Cancelled',
            isActive: false,
            respondedAt: new Date(),
            closureReason: reason,
          },
        },
        { session }
      );
    });
  } finally {
    await session.endSession();
  }

  const counterpartyId = isOwner ? updatedTxn.borrowerId : updatedTxn.ownerId;
  const [actorDoc, bookDoc] = await Promise.all([
    User.findById(userId).select('fullName').lean(),
    Book.findById(updatedTxn.bookId).select('title').lean(),
  ]);
  const actorName = actorDoc?.fullName || 'A participant';
  const bookTitle = bookDoc?.title || 'the book';

  await createNotificationSafe({
    recipientId: counterpartyId,
    actorId: userId,
    type: 'REQUEST_CANCELLED',
    title: 'Reservation Cancelled',
    message: `${actorName} cancelled the pre-handover reservation for "${bookTitle}" (${reason}).`,
    relatedEntity: { entityType: 'BorrowTransaction', entityId: updatedTxn._id },
  });

  return sanitizeTransactionForRole(updatedTxn, userId);
}
