import mongoose from 'mongoose';

export const NOTIFICATION_TYPES = [
  'REQUEST_RECEIVED',
  'EXCHANGE_RECEIVED',
  'REQUEST_ACCEPTED',
  'REQUEST_REJECTED',
  'REQUEST_CANCELLED',
  'BOOK_RESERVED',
  'BOOK_HANDED_OVER',
  'RETURN_REMINDER',
  'RETURN_INITIATED',
  'BOOK_RETURNED',
  'RESERVATION_EXPIRED',
  'DISPUTE_OPENED',
  'DISPUTE_UPDATED',
  'REVIEW_RECEIVED',
];

const notificationSchema = new mongoose.Schema(
  {
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    type: {
      type: String,
      enum: NOTIFICATION_TYPES,
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 400,
    },
    relatedEntity: {
      entityType: {
        type: String,
        enum: ['Book', 'Request', 'BorrowTransaction', 'Dispute'],
      },
      entityId: { type: mongoose.Schema.Types.ObjectId },
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    readAt: {
      type: Date,
      default: null,
    },
    emailStatus: {
      type: String,
      enum: ['sent', 'skipped', 'failed'],
      default: 'skipped',
    },
  },
  { timestamps: true }
);

notificationSchema.index({ recipientId: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 7776000 }); // 90-day TTL

export const Notification = mongoose.model('Notification', notificationSchema);
