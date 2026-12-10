import { isCloudinaryConfigured, uploadImageBuffer } from '../config/cloudinary.js';
import { BorrowTransaction } from '../models/BorrowTransaction.js';
import { Dispute } from '../models/Dispute.js';
import { assertValidImageMagicBytes } from '../middleware/uploadMiddleware.js';
import { AppError } from '../utils/AppError.js';
import { createNotificationSafe } from './notificationService.js';

export async function createDispute(reporterId, payload, files = []) {
  const txn = await BorrowTransaction.findById(payload.transactionId);
  if (!txn) {
    throw new AppError(404, 'Transaction not found', 'TRANSACTION_NOT_FOUND');
  }

  const isOwner = txn.ownerId.toString() === reporterId;
  const isBorrower = txn.borrowerId.toString() === reporterId;
  if (!isOwner && !isBorrower) {
    throw new AppError(403, 'Only transaction participants can file a dispute', 'FORBIDDEN');
  }

  const reportedUserId = isOwner ? txn.borrowerId : txn.ownerId;

  const evidenceImages = [];
  if (files && files.length > 0) {
    if (!isCloudinaryConfigured) {
      throw new AppError(503, 'Image upload service is not configured', 'UPLOAD_UNAVAILABLE');
    }
    for (const file of files) {
      assertValidImageMagicBytes(file.buffer);
      const uploaded = await uploadImageBuffer(file.buffer, 'bookmate/disputes');
      evidenceImages.push(uploaded);
    }
  }

  let dispute;
  try {
    dispute = await Dispute.create({
      transactionId: txn._id,
      bookId: txn.bookId,
      reporterId,
      reportedUserId,
      category: payload.category,
      description: payload.description,
      evidenceImages,
    });
  } catch (err) {
    if (err.code === 11000) {
      throw new AppError(
        409,
        'An open dispute for this category already exists on this transaction',
        'DUPLICATE_OPEN_DISPUTE'
      );
    }
    throw err;
  }

  if (['DAMAGED_BOOK', 'LOST_BOOK', 'OVERDUE_UNRETURNED'].includes(payload.category)) {
    txn.status = 'Disputed';
    await txn.save();
  }

  await createNotificationSafe({
    recipientId: reportedUserId,
    actorId: reporterId,
    type: 'DISPUTE_OPENED',
    title: 'Dispute Opened',
    message: `A dispute (${payload.category}) was opened on a shared book transaction.`,
    relatedEntity: { entityType: 'Dispute', entityId: dispute._id },
  });

  return dispute;
}

export async function getDisputes(userId, { status, page = 1, limit = 12 }) {
  const filter = { $or: [{ reporterId: userId }, { reportedUserId: userId }] };
  if (status) filter.status = status;

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Dispute.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('bookId', 'title author')
      .populate('reporterId', 'fullName')
      .populate('reportedUserId', 'fullName')
      .lean(),
    Dispute.countDocuments(filter),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function resolveDispute(userId, disputeId, resolutionNotes) {
  const dispute = await Dispute.findById(disputeId);
  if (!dispute) {
    throw new AppError(404, 'Dispute not found', 'DISPUTE_NOT_FOUND');
  }
  const isParticipant =
    dispute.reporterId.toString() === userId || dispute.reportedUserId.toString() === userId;
  if (!isParticipant) {
    throw new AppError(403, 'Not authorized to resolve this dispute', 'FORBIDDEN');
  }
  if (['Resolved', 'Closed'].includes(dispute.status)) {
    throw new AppError(409, 'Dispute is already resolved', 'DISPUTE_ALREADY_CLOSED');
  }

  dispute.status = 'Resolved';
  dispute.isOpen = false;
  dispute.resolutionNotes = resolutionNotes;
  dispute.resolvedAt = new Date();
  await dispute.save();

  return dispute;
}
