import mongoose from 'mongoose';
import { Book } from '../models/Book.js';
import { BorrowTransaction } from '../models/BorrowTransaction.js';
import { Dispute } from '../models/Dispute.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { createNotificationSafe } from './notificationService.js';
import { normalizeTrustStats } from './reviewService.js';

function escapeRegex(str) {
  return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listAdminDisputes({ status, category, page = 1, limit = 12 }) {
  const filter = {};
  if (status) filter.status = status;
  if (category) filter.category = category;

  const skip = (page - 1) * limit;
  const [
    items,
    total,
    openCount,
    underReviewCount,
    resolvedCount,
    closedCount,
    suspendedUsersCount,
  ] = await Promise.all([
    Dispute.find(filter)
      .sort({ isOpen: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('bookId', 'title author status condition')
      .populate('transactionId', 'status transactionType dueDate')
      .populate('reporterId', 'fullName email accountStatus')
      .populate('reportedUserId', 'fullName email accountStatus trustStats suspensionReason')
      .populate('resolvedBy', 'fullName')
      .lean(),
    Dispute.countDocuments(filter),
    Dispute.countDocuments({ status: 'Open' }),
    Dispute.countDocuments({ status: 'UnderReview' }),
    Dispute.countDocuments({ status: 'Resolved' }),
    Dispute.countDocuments({ status: 'Closed' }),
    User.countDocuments({ accountStatus: 'suspended' }),
  ]);

  return {
    items,
    summary: {
      openCount,
      underReviewCount,
      resolvedCount: resolvedCount + closedCount,
      suspendedUsersCount,
    },
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function moderateDispute(
  adminId,
  disputeId,
  { status, resolutionNotes, suspendReportedUser = false, suspensionReason = '', bookStatusOverride }
) {
  const existing = await Dispute.findById(disputeId);
  if (!existing) {
    throw new AppError(404, 'Dispute not found', 'DISPUTE_NOT_FOUND');
  }

  if (suspendReportedUser && existing.reportedUserId.toString() === adminId) {
    throw new AppError(400, 'Cannot suspend your own admin account', 'SELF_ACTION_FORBIDDEN');
  }

  const session = await mongoose.startSession();
  let updatedDispute;

  try {
    await session.withTransaction(async () => {
      const isOpen = ['Open', 'UnderReview'].includes(status);
      updatedDispute = await Dispute.findByIdAndUpdate(
        disputeId,
        {
          $set: {
            status,
            isOpen,
            resolutionNotes,
            resolvedBy: adminId,
            adminActionTaken: suspendReportedUser ? 'account_suspended' : 'moderated',
            resolvedAt: isOpen ? null : new Date(),
          },
        },
        { new: true, session }
      );

      if (suspendReportedUser) {
        const target = await User.findById(existing.reportedUserId).session(session);
        if (target && target.role !== 'admin') {
          target.accountStatus = 'suspended';
          target.suspensionReason = suspensionReason || resolutionNotes;
          target.refreshTokenVersion = (target.refreshTokenVersion || 0) + 1;
          await target.save({ session });
        }
      }

      if (bookStatusOverride) {
        await Book.findByIdAndUpdate(
          existing.bookId,
          { $set: { status: bookStatusOverride } },
          { session }
        );
        await BorrowTransaction.findByIdAndUpdate(
          existing.transactionId,
          { $set: { isActive: false } },
          { session }
        );
      }
    });
  } finally {
    await session.endSession();
  }

  await Promise.all([
    createNotificationSafe({
      recipientId: existing.reporterId,
      actorId: adminId,
      type: 'DISPUTE_UPDATED',
      title: `Dispute ${status}`,
      message: `Admin moderation update: "${resolutionNotes}".`,
      relatedEntity: { entityType: 'Dispute', entityId: existing._id },
    }),
    createNotificationSafe({
      recipientId: existing.reportedUserId,
      actorId: adminId,
      type: 'DISPUTE_UPDATED',
      title: `Dispute ${status}`,
      message: `A dispute involving your transaction is now ${status}: "${resolutionNotes}".`,
      relatedEntity: { entityType: 'Dispute', entityId: existing._id },
    }),
  ]);

  return updatedDispute;
}

export async function listAdminUsers({ accountStatus, q, page = 1, limit = 12 }) {
  const filter = { accountStatus: { $ne: 'deleted' } };
  if (accountStatus) {
    filter.accountStatus = accountStatus;
  }
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ fullName: rx }, { email: rx }];
  }

  const skip = (page - 1) * limit;
  const [users, total] = await Promise.all([
    User.find(filter)
      .select('fullName email role accountStatus suspensionReason trustStats location createdAt')
      .sort({ accountStatus: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  const userIds = users.map((u) => u._id);
  const disputeCounts =
    userIds.length > 0
      ? await Dispute.aggregate([
          { $match: { reportedUserId: { $in: userIds } } },
          {
            $group: {
              _id: '$reportedUserId',
              totalDisputes: { $sum: 1 },
              openDisputes: { $sum: { $cond: ['$isOpen', 1, 0] } },
            },
          },
        ])
      : [];

  const countMap = new Map(disputeCounts.map((d) => [d._id.toString(), d]));

  return {
    items: users.map((u) => {
      const counts = countMap.get(u._id.toString());
      return {
        ...u,
        trustStats: normalizeTrustStats(u.trustStats),
        disputesAgainstCount: counts?.totalDisputes || 0,
        openDisputesAgainstCount: counts?.openDisputes || 0,
      };
    }),
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function updateUserAccountStatus(adminId, targetUserId, { status, reason = '' }) {
  if (adminId === targetUserId) {
    throw new AppError(400, 'Cannot modify your own admin account status', 'SELF_ACTION_FORBIDDEN');
  }

  const user = await User.findById(targetUserId);
  if (!user || user.accountStatus === 'deleted') {
    throw new AppError(404, 'User not found', 'USER_NOT_FOUND');
  }
  if (user.role === 'admin') {
    throw new AppError(403, 'Cannot suspend or modify another admin account', 'CANNOT_MODIFY_ADMIN');
  }

  user.accountStatus = status;
  if (status === 'suspended') {
    user.suspensionReason = reason || 'Suspended by administrator due to policy violations';
    user.refreshTokenVersion = (user.refreshTokenVersion || 0) + 1;
  } else {
    user.suspensionReason = null;
  }
  await user.save();

  return user.toSafeJSON();
}
