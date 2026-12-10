import mongoose from 'mongoose';

export const REQUEST_TYPES = ['borrow', 'exchange'];
export const REQUEST_STATUSES = ['Pending', 'Accepted', 'Rejected', 'Cancelled', 'Completed'];

const requestSchema = new mongoose.Schema(
  {
    bookId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Book',
      required: true,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    requesterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    requestType: {
      type: String,
      enum: REQUEST_TYPES,
      required: true,
    },
    offeredBookId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Book',
      default: null,
    },
    message: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    requestedDurationDays: {
      type: Number,
      default: 14,
      min: 3,
      max: 60,
    },
    idempotencyKey: {
      type: String,
      trim: true,
      default: null,
    },
    status: {
      type: String,
      enum: REQUEST_STATUSES,
      default: 'Pending',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    closureReason: {
      type: String,
      trim: true,
      maxlength: 200,
      default: null,
    },
    respondedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Prevent duplicate active requests by same seeker for same book (MongoDB 5.0+ compatible)
requestSchema.index(
  { bookId: 1, requesterId: 1 },
  {
    unique: true,
    partialFilterExpression: { isActive: true },
  }
);

// Database-level guarantee: at most ONE Accepted request per book
requestSchema.index(
  { bookId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'Accepted' },
  }
);

// Prevent duplicate creation on client retry with same idempotencyKey
requestSchema.index(
  { requesterId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  }
);

requestSchema.index({ ownerId: 1, status: 1, createdAt: -1 });
requestSchema.index({ requesterId: 1, status: 1, createdAt: -1 });

export const Request = mongoose.model('Request', requestSchema);
