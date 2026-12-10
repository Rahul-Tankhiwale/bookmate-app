import mongoose from 'mongoose';

const geoCacheSchema = new mongoose.Schema({
  pinCode: {
    type: String,
    required: true,
    unique: true,
    trim: true,
  },
  city: {
    type: String,
    trim: true,
    default: '',
  },
  state: {
    type: String,
    trim: true,
    default: '',
  },
  geo: {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point',
    },
    coordinates: {
      type: [Number], // [lng, lat]
      required: true,
    },
  },
  provider: {
    type: String,
    enum: ['locationiq', 'nominatim', 'seed'],
    default: 'locationiq',
  },
  createdAt: {
    type: Date,
    default: Date.now,
    expires: 7776000, // 90-day TTL
  },
});

export const GeoCache = mongoose.model('GeoCache', geoCacheSchema);
