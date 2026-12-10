import mongoose from 'mongoose';

export const DISPUTE_CATEGORIES = [
  'DAMAGED_BOOK',
  'OVERDUE_UNRETURNED',
  'LOST_BOOK',
  'WRONG_CONDITION',
  'NO_SHOW_HANDOVER',
  'OTHER',
];

export const DISPUTE_STATUSES = ['Open', 'UnderReview', 'Resolved', 'Closed'];

const disputeSchema = new mongoose.Schema(
  {
    transactionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BorrowTransaction',
      required: true,
    },
    bookId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Book',
      required: true,
    },
    reporterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    reportedUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    category: {
      type: String,
      enum: DISPUTE_CATEGORIES,
      required: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 1500,
    },
    evidenceImages: [
      {
        _id: false,
        url: { type: String, required: true },
        publicId: { type: String, required: true },
      },
    ],
    status: {
      type: String,
      enum: DISPUTE_STATUSES,
      default: 'Open',
    },
    isOpen: {
      type: Boolean,
      default: true,
    },
    resolutionNotes: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    adminActionTaken: {
      type: String,
      trim: true,
      default: '',
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

disputeSchema.index(
  { transactionId: 1, reporterId: 1, category: 1 },
  {
    unique: true,
    partialFilterExpression: { isOpen: true },
  }
);
disputeSchema.index({ reporterId: 1, createdAt: -1 });
disputeSchema.index({ status: 1, createdAt: -1 });

export const Dispute = mongoose.model('Dispute', disputeSchema);
