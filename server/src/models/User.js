import mongoose from 'mongoose';

const geoPointSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point',
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      validate: {
        validator: (coords) =>
          Array.isArray(coords) &&
          coords.length === 2 &&
          coords[0] >= -180 &&
          coords[0] <= 180 &&
          coords[1] >= -90 &&
          coords[1] <= 90,
        message: 'Coordinates must be [longitude, latitude] within valid bounds',
      },
    },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    profileImage: {
      url: { type: String, default: null },
      publicId: { type: String, default: null },
    },
    phone: {
      type: String,
      trim: true,
      default: null,
    },
    whatsappNumber: {
      type: String,
      trim: true,
      default: null,
    },
    location: {
      pinCode: { type: String, trim: true, default: null },
      city: { type: String, trim: true, maxlength: 80, default: null },
      state: { type: String, trim: true, maxlength: 80, default: null },
      country: { type: String, trim: true, maxlength: 80, default: null },
      cityLower: { type: String, trim: true, lowercase: true, default: null },
      stateLower: { type: String, trim: true, lowercase: true, default: null },
      countryLower: { type: String, trim: true, lowercase: true, default: null },
      geo: { type: geoPointSchema, default: undefined },
      updatedAt: { type: Date, default: null },
    },
    accountStatus: {
      type: String,
      enum: ['active', 'deactivated', 'suspended', 'deleted'],
      default: 'active',
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
    },
    suspensionReason: {
      type: String,
      trim: true,
      default: null,
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    emailNotificationsEnabled: {
      type: Boolean,
      default: true,
    },
    trustStats: {
      averageRating: { type: Number, default: 0, min: 0, max: 5 },
      ratingsCount: { type: Number, default: 0, min: 0 },
      completedShares: { type: Number, default: 0, min: 0 },
    },
    emailVerificationTokenHash: { type: String, select: false, default: null },
    emailVerificationExpiresAt: { type: Date, default: null },
    passwordResetTokenHash: { type: String, select: false, default: null },
    passwordResetExpiresAt: { type: Date, default: null },
    refreshTokenVersion: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

userSchema.index({ 'location.geo': '2dsphere' }, { sparse: true });
userSchema.index({
  accountStatus: 1,
  'location.countryLower': 1,
  'location.stateLower': 1,
  'location.cityLower': 1,
  'location.pinCode': 1,
});

userSchema.pre('save', function syncLocationMatchKeys(next) {
  if (this.location) {
    this.location.countryLower = this.location.country
      ? this.location.country.trim().toLowerCase()
      : null;
    this.location.stateLower = this.location.state
      ? this.location.state.trim().toLowerCase()
      : null;
    this.location.cityLower = this.location.city
      ? this.location.city.trim().toLowerCase()
      : null;
    if (this.location.pinCode) {
      this.location.pinCode = this.location.pinCode.trim().toUpperCase();
    }
  }
  next();
});

userSchema.methods.toSafeJSON = function toSafeJSON() {
  const obj = this.toObject();
  delete obj.passwordHash;
  delete obj.emailVerificationTokenHash;
  delete obj.passwordResetTokenHash;
  delete obj.__v;
  if (obj.location) {
    obj.location = {
      pinCode: obj.location.pinCode || null,
      city: obj.location.city || null,
      state: obj.location.state || null,
      country: obj.location.country || null,
      hasCoordinates: Boolean(obj.location.geo?.coordinates?.length === 2),
      hasLocation: Boolean(
        obj.location.pinCode || obj.location.geo?.coordinates?.length === 2
      ),
      updatedAt: obj.location.updatedAt || null,
    };
  }
  return obj;
};

export const User = mongoose.model('User', userSchema);
