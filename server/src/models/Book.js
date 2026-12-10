import mongoose from 'mongoose';

export const BOOK_CATEGORIES = [
  'Fiction',
  'Non-Fiction',
  'Academic',
  'Technology',
  'Biography',
  'Self-Help',
  'Science',
  'History',
  'Children',
  'Other',
];

export const BOOK_CONDITIONS = ['New', 'Like New', 'Good', 'Acceptable'];
export const BOOK_LISTING_MODES = ['borrow', 'exchange', 'both'];
export const BOOK_STATUSES = ['Available', 'Reserved', 'Borrowed', 'Inactive'];

const bookSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 150,
    },
    author: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 100,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    category: {
      type: String,
      enum: BOOK_CATEGORIES,
      required: true,
    },
    isbn: {
      type: String,
      trim: true,
      default: null,
    },
    coverImage: {
      url: { type: String, default: null },
      publicId: { type: String, default: null },
    },
    condition: {
      type: String,
      enum: BOOK_CONDITIONS,
      required: true,
    },
    listingMode: {
      type: String,
      enum: BOOK_LISTING_MODES,
      default: 'both',
    },
    borrowDurationDays: {
      type: Number,
      default: 14,
      min: 3,
      max: 60,
    },
    status: {
      type: String,
      enum: BOOK_STATUSES,
      default: 'Available',
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [longitude, latitude] - private, stripped in public projections
        default: undefined,
        validate: {
          validator: (coords) =>
            coords === undefined ||
            (Array.isArray(coords) &&
              coords.length === 2 &&
              coords[0] >= -180 &&
              coords[0] <= 180 &&
              coords[1] >= -90 &&
              coords[1] <= 90),
          message: 'Invalid book GeoJSON coordinates',
        },
      },
    },
    locationMeta: {
      pinCode: { type: String, trim: true, default: null },
      city: { type: String, trim: true, default: null },
      state: { type: String, trim: true, default: null },
      country: { type: String, trim: true, default: null },
      cityLower: { type: String, trim: true, lowercase: true, default: null },
      stateLower: { type: String, trim: true, lowercase: true, default: null },
      countryLower: { type: String, trim: true, lowercase: true, default: null },
    },
    approximateArea: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
  },
  { timestamps: true }
);

bookSchema.index({ location: '2dsphere' }, { sparse: true });
bookSchema.index({ ownerId: 1, status: 1 });
bookSchema.index({ status: 1, category: 1, condition: 1 });
bookSchema.index({
  status: 1,
  'locationMeta.countryLower': 1,
  'locationMeta.stateLower': 1,
  'locationMeta.cityLower': 1,
  'locationMeta.pinCode': 1,
});
bookSchema.index({ title: 'text', author: 'text' });
bookSchema.index({ ownerId: 1, isbn: 1 }, { sparse: true });

export const Book = mongoose.model('Book', bookSchema);
