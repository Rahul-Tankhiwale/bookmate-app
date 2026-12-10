import mongoose from 'mongoose';
import { Book } from '../models/Book.js';
import { BorrowTransaction } from '../models/BorrowTransaction.js';
import { Review } from '../models/Review.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { createNotificationSafe } from './notificationService.js';

export function normalizeTrustStats(stats) {
  return {
    averageRating: Number(stats?.averageRating || 0),
    ratingsCount: Number(stats?.ratingsCount || 0),
    completedShares: Number(stats?.completedShares || 0),
  };
}

export async function submitTransactionReview(reviewerId, transactionId, { rating, comment = '', tags = [] }) {
  const txn = await BorrowTransaction.findById(transactionId).lean();
  if (!txn) {
    throw new AppError(404, 'Transaction not found', 'TRANSACTION_NOT_FOUND');
  }

  const isOwner = txn.ownerId.toString() === reviewerId;
  const isBorrower = txn.borrowerId.toString() === reviewerId;
  if (!isOwner && !isBorrower) {
    throw new AppError(403, 'Only participants can rate this transaction', 'FORBIDDEN');
  }

  if (txn.status !== 'Completed') {
    throw new AppError(
      409,
      'You can leave a rating and review only after the transaction is Completed',
      'TRANSACTION_NOT_COMPLETED'
    );
  }

  const reviewerRole = isOwner ? 'owner' : 'borrower';
  const revieweeId = isOwner ? txn.borrowerId : txn.ownerId;
  const cleanTags = [...new Set(Array.isArray(tags) ? tags : [])].slice(0, 4);

  const session = await mongoose.startSession();
  let createdReview;
  let updatedStats = null;

  try {
    await session.withTransaction(async () => {
      try {
        const [doc] = await Review.create(
          [
            {
              transactionId,
              bookId: txn.bookId,
              reviewerId,
              revieweeId,
              reviewerRole,
              rating,
              comment,
              tags: cleanTags,
            },
          ],
          { session }
        );
        createdReview = doc;
      } catch (err) {
        if (err?.code === 11000) {
          throw new AppError(
            409,
            'You have already reviewed this transaction',
            'DUPLICATE_REVIEW'
          );
        }
        throw err;
      }

      const [agg] = await Review.aggregate([
        { $match: { revieweeId: new mongoose.Types.ObjectId(revieweeId) } },
        {
          $group: {
            _id: '$revieweeId',
            avgRating: { $avg: '$rating' },
            count: { $sum: 1 },
          },
        },
      ]).session(session);

      const averageRating = agg ? Math.round(agg.avgRating * 10) / 10 : rating;
      const ratingsCount = agg ? agg.count : 1;

      const updatedUser = await User.findByIdAndUpdate(
        revieweeId,
        {
          $set: {
            'trustStats.averageRating': averageRating,
            'trustStats.ratingsCount': ratingsCount,
          },
        },
        { new: true, session }
      ).select('trustStats');

      updatedStats = normalizeTrustStats(updatedUser?.trustStats);
    });
  } finally {
    await session.endSession();
  }

  const [reviewerDoc, bookDoc] = await Promise.all([
    User.findById(reviewerId).select('fullName').lean(),
    Book.findById(txn.bookId).select('title').lean(),
  ]);
  const reviewerName = reviewerDoc?.fullName || 'A reader';
  const bookTitle = bookDoc?.title || 'your book share';

  await createNotificationSafe({
    recipientId: revieweeId,
    actorId: reviewerId,
    type: 'REVIEW_RECEIVED',
    title: 'New Reader Review Received',
    message: `${reviewerName} rated you ${rating}/5 stars for "${bookTitle}".`,
    relatedEntity: { entityType: 'BorrowTransaction', entityId: txn._id },
  });

  return {
    review: createdReview.toObject(),
    revieweeTrustStats: updatedStats,
  };
}

export async function getUserTrustAndReviews(userId, { limit = 6 } = {}) {
  const user = await User.findById(userId)
    .select('fullName profileImage trustStats accountStatus')
    .lean();

  if (!user || user.accountStatus !== 'active') {
    throw new AppError(404, 'User not found', 'USER_NOT_FOUND');
  }

  const reviews = await Review.find({ revieweeId: userId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate('reviewerId', 'fullName profileImage')
    .populate('bookId', 'title')
    .lean();

  return {
    user: {
      _id: user._id,
      fullName: user.fullName,
      profileImage: user.profileImage || null,
      trustStats: normalizeTrustStats(user.trustStats),
    },
    reviews,
  };
}
