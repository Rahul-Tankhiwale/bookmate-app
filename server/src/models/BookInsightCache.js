import mongoose from 'mongoose';

const bookInsightCacheSchema = new mongoose.Schema({
  cacheKey: {
    type: String,
    required: true,
    unique: true,
    trim: true,
  },
  title: {
    type: String,
    trim: true,
    default: '',
  },
  author: {
    type: String,
    trim: true,
    default: '',
  },
  readingVibeAndPace: {
    type: String,
    required: true,
    trim: true,
    maxlength: 120,
  },
  summaryBullets: {
    type: [String],
    required: true,
    validate: {
      validator: (arr) => Array.isArray(arr) && arr.length === 3,
      message: 'summaryBullets must contain exactly 3 items',
    },
  },
  idealFor: {
    type: String,
    required: true,
    trim: true,
    maxlength: 220,
  },
  similarBooks: {
    type: [String],
    default: [],
  },
  provider: {
    type: String,
    default: 'gemini',
  },
  createdAt: {
    type: Date,
    default: Date.now,
    expires: 15552000, // 180-day TTL
  },
});

export const BookInsightCache = mongoose.model('BookInsightCache', bookInsightCacheSchema);
