import mongoose from 'mongoose';

export const TRANSACTION_STATUSES = [
  'Reserved',
  'Borrowed',
  'ReturnPending',
  'Completed',
  'Cancelled',
  'Expired',
  'Disputed',
];

export const ACTIVE_TRANSACTION_STATUSES = ['Reserved', 'Borrowed', 'ReturnPending'];
export const RESERVATION_EXPIRY_HOURS = 72;

const borrowTransactionSchema = new mongoose.Schema(
  {
    requestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Request',
      required: true,
      unique: true,
    },
    bookId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Book',
      required: true,
    },
    offeredBookId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Book',
      default: null,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    borrowerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    transactionType: {
      type: String,
      enum: ['borrow', 'exchange'],
      required: true,
    },
    requestedDurationDays: {
      type: Number,
      default: 14,
      min: 3,
      max: 60,
    },
    status: {
      type: String,
      enum: TRANSACTION_STATUSES,
      default: 'Reserved',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    reservationExpiresAt: {
      type: Date,
      required: true,
    },
    handoverConfirmedByOwner: {
      type: Boolean,
      default: false,
    },
    handoverConfirmedByBorrower: {
      type: Boolean,
      default: false,
    },
    handoverAt: {
      type: Date,
      default: null,
    },
    handoverOtp: {
      type: String,
      default: null,
    },
    handoverOtpAttempts: {
      type: Number,
      default: 0,
    },
    handoverOtpLockedUntil: {
      type: Date,
      default: null,
    },
    returnOtp: {
      type: String,
      default: null,
    },
    returnOtpAttempts: {
      type: Number,
      default: 0,
    },
    returnOtpLockedUntil: {
      type: Date,
      default: null,
    },
    returnOtpVerifiedAt: {
      type: Date,
      default: null,
    },
    dueDate: {
      type: Date,
      default: null,
    },
    borrowerMarkedReturnedAt: {
      type: Date,
      default: null,
    },
    ownerConfirmedReturnAt: {
      type: Date,
      default: null,
    },
    returnedAt: {
      type: Date,
      default: null,
    },
    returnNotes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
  },
  { timestamps: true }
);

// Database-level guarantee: at most ONE active transaction per physical book
borrowTransactionSchema.index(
  { bookId: 1 },
  {
    unique: true,
    partialFilterExpression: { isActive: true },
  }
);

borrowTransactionSchema.index({ ownerId: 1, status: 1, createdAt: -1 });
borrowTransactionSchema.index({ borrowerId: 1, status: 1, createdAt: -1 });

export const BorrowTransaction = mongoose.model('BorrowTransaction', borrowTransactionSchema);
