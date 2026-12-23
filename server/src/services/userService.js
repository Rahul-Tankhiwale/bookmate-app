import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import {
  deleteImageByPublicId,
  isCloudinaryConfigured,
  uploadImageBuffer,
} from '../config/cloudinary.js';
import { env } from '../config/env.js';
import { Book } from '../models/Book.js';
import { ACTIVE_TRANSACTION_STATUSES, BorrowTransaction } from '../models/BorrowTransaction.js';
import { Request } from '../models/Request.js';
import { User } from '../models/User.js';
import { assertValidImageMagicBytes } from '../middleware/uploadMiddleware.js';
import { AppError } from '../utils/AppError.js';
import {
  computeLocationMatch,
  formatApproximateArea,
  normalizeLocationFields,
  tryGeocodeLocation,
} from './geocodeService.js';
import { normalizeTrustStats } from './reviewService.js';

const AVG_BOOK_PRICE_INR = 350;

export async function getUserProfile(userId) {
  const user = await User.findById(userId);
  if (!user || user.accountStatus !== 'active') {
    throw new AppError(404, 'User not found', 'USER_NOT_FOUND');
  }
  return user.toSafeJSON();
}

export async function getUserImpactStats(userId) {
  const [
    user,
    totalListedBooks,
    availableBooks,
    pendingIncoming,
    pendingSent,
    activeTransactions,
    completedSharesAsOwner,
    completedExchangesAsBorrower,
    completedExchangesAsOwner,
    booksBorrowedCompleted,
    booksCurrentlyReading,
  ] = await Promise.all([
    User.findById(userId).select('trustStats accountStatus').lean(),
    Book.countDocuments({ ownerId: userId }),
    Book.countDocuments({ ownerId: userId, status: 'Available' }),
    Request.countDocuments({ ownerId: userId, status: 'Pending' }),
    Request.countDocuments({ requesterId: userId, status: 'Pending' }),
    BorrowTransaction.countDocuments({
      $or: [{ ownerId: userId }, { borrowerId: userId }],
      status: { $in: ACTIVE_TRANSACTION_STATUSES },
    }),
    BorrowTransaction.countDocuments({ ownerId: userId, status: 'Completed' }),
    BorrowTransaction.countDocuments({
      borrowerId: userId,
      transactionType: 'exchange',
      status: 'Completed',
    }),
    BorrowTransaction.countDocuments({
      ownerId: userId,
      transactionType: 'exchange',
      status: 'Completed',
    }),
    BorrowTransaction.countDocuments({ borrowerId: userId, status: 'Completed' }),
    BorrowTransaction.countDocuments({
      borrowerId: userId,
      status: { $in: ['Borrowed', 'ReturnPending'] },
    }),
  ]);

  if (!user || user.accountStatus !== 'active') {
    throw new AppError(404, 'User not found', 'USER_NOT_FOUND');
  }

  const trustStats = normalizeTrustStats(user.trustStats);
  const totalBooksShared = Math.max(
    trustStats.completedShares,
    completedSharesAsOwner + completedExchangesAsBorrower
  );
  const booksReadLocally =
    booksBorrowedCompleted + completedExchangesAsOwner + booksCurrentlyReading;
  const estimatedMoneySavedInr = booksReadLocally * AVG_BOOK_PRICE_INR;

  return {
    totalBooksShared,
    booksReadLocally,
    estimatedMoneySavedInr,
    avgBookPriceInr: AVG_BOOK_PRICE_INR,
    totalListedBooks,
    availableBooks,
    pendingIncoming,
    pendingSent,
    activeTransactions,
    trustStats,
  };
}

export async function updateUserProfile(userId, payload, avatarFile = null) {
  const user = await User.findById(userId);
  if (!user || user.accountStatus !== 'active') {
    throw new AppError(404, 'User not found', 'USER_NOT_FOUND');
  }

  if (payload.fullName !== undefined) user.fullName = payload.fullName;
  if (payload.phone !== undefined) user.phone = payload.phone;
  if (payload.whatsappNumber !== undefined) user.whatsappNumber = payload.whatsappNumber;
  if (payload.emailNotificationsEnabled !== undefined) {
    user.emailNotificationsEnabled = payload.emailNotificationsEnabled;
  }

  if (avatarFile) {
    assertValidImageMagicBytes(avatarFile.buffer);
    if (!isCloudinaryConfigured) {
      throw new AppError(503, 'Image upload service is not configured', 'UPLOAD_UNAVAILABLE');
    }
    const oldPublicId = user.profileImage?.publicId;
    const uploaded = await uploadImageBuffer(avatarFile.buffer, 'bookmate/avatars');
    user.profileImage = uploaded;
    if (oldPublicId) {
      await deleteImageByPublicId(oldPublicId);
    }
  }

  await user.save();
  return user.toSafeJSON();
}

export async function changeUserPassword(userId, { currentPassword, newPassword }) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user || user.accountStatus !== 'active') {
    throw new AppError(404, 'User not found', 'USER_NOT_FOUND');
  }

  const valid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!valid) {
    throw new AppError(401, 'Current password is incorrect', 'INVALID_CURRENT_PASSWORD');
  }

  user.passwordHash = await bcrypt.hash(newPassword, env.BCRYPT_SALT_ROUNDS);
  user.refreshTokenVersion += 1;
  await user.save();
}

export async function updateUserLocation(userId, payload) {
  const user = await User.findById(userId);
  if (!user || user.accountStatus !== 'active') {
    throw new AppError(404, 'User not found', 'USER_NOT_FOUND');
  }

  let coordinates = user.location?.geo?.coordinates || null;
  let pinCode = payload.pinCode || user.location?.pinCode || '';
  let city = payload.city || user.location?.city || '';
  let state = payload.state || user.location?.state || '';
  let country = payload.country || user.location?.country || 'India';

  if (payload.mode === 'pin') {
    const resolved = await tryGeocodeLocation({ country, state, city, pinCode });
    if (resolved?.coordinates) coordinates = resolved.coordinates;
    if (!city && resolved?.city) city = resolved.city;
    if (!state && resolved?.state) state = resolved.state;
  } else {
    coordinates = [payload.lng, payload.lat];
  }

  const normalized = normalizeLocationFields({ country, state, city, pinCode });
  const approximateArea = formatApproximateArea(
    normalized.city,
    normalized.state,
    normalized.pinCode,
    normalized.country
  );
  const geoPoint = coordinates ? { type: 'Point', coordinates } : undefined;

  user.location = {
    pinCode: normalized.pinCode,
    city: normalized.city,
    state: normalized.state,
    country: normalized.country,
    cityLower: normalized.cityLower,
    stateLower: normalized.stateLower,
    countryLower: normalized.countryLower,
    ...(geoPoint ? { geo: geoPoint } : {}),
    updatedAt: new Date(),
  };
  await user.save();

  const bookUpdate = await Book.updateMany(
    { ownerId: user._id },
    {
      $set: {
        ...(geoPoint ? { location: geoPoint } : {}),
        locationMeta: normalized,
        approximateArea,
      },
    }
  );

  return {
    location: user.toSafeJSON().location,
    approximateArea,
    updatedBooksCount: bookUpdate.modifiedCount,
  };
}

export async function getLocalReaderMatches(userId, { scope = 'all', page = 1, limit = 12 }) {
  const currentUser = await User.findById(userId).lean();
  if (!currentUser || currentUser.accountStatus !== 'active') {
    throw new AppError(404, 'User not found', 'USER_NOT_FOUND');
  }

  const loc = currentUser.location || {};
  if (!loc.stateLower && !loc.pinCode) {
    return {
      items: [],
      meta: { page, limit, total: 0, totalPages: 1 },
    };
  }

  const filter = {
    _id: { $ne: currentUser._id },
    accountStatus: 'active',
  };
  if (loc.countryLower) {
    filter['location.countryLower'] = loc.countryLower;
  }

  if (scope === 'same_pin') {
    if (!loc.pinCode) return { items: [], meta: { page, limit, total: 0, totalPages: 1 } };
    filter['location.pinCode'] = loc.pinCode;
    if (loc.stateLower) filter['location.stateLower'] = loc.stateLower;
  } else if (scope === 'same_city') {
    if (!loc.cityLower || !loc.stateLower) {
      return { items: [], meta: { page, limit, total: 0, totalPages: 1 } };
    }
    filter['location.stateLower'] = loc.stateLower;
    filter['location.cityLower'] = loc.cityLower;
  } else {
    // same_state or all
    if (!loc.stateLower) return { items: [], meta: { page, limit, total: 0, totalPages: 1 } };
    filter['location.stateLower'] = loc.stateLower;
  }

  const users = await User.find(filter)
    .select(
      'fullName profileImage.url trustStats location.country location.state location.city location.pinCode location.countryLower location.stateLower location.cityLower'
    )
    .lean();

  const matchRank = { SAME_PIN: 1, SAME_CITY: 2, SAME_STATE: 3 };
  const ranked = users
    .map((u) => {
      const matchType = computeLocationMatch(loc, u.location);
      return {
        _id: u._id,
        fullName: u.fullName,
        profileImage: u.profileImage?.url ? { url: u.profileImage.url } : null,
        trustStats: normalizeTrustStats(u.trustStats),
        location: {
          country: u.location?.country || null,
          state: u.location?.state || null,
          city: u.location?.city || null,
          pinCode: u.location?.pinCode || null,
        },
        matchType,
      };
    })
    .filter((u) => Boolean(u.matchType))
    .sort((a, b) => (matchRank[a.matchType] || 9) - (matchRank[b.matchType] || 9));

  const total = ranked.length;
  const skip = (page - 1) * limit;
  const paged = ranked.slice(skip, skip + limit);

  if (paged.length > 0) {
    const counts = await Book.aggregate([
      {
        $match: {
          ownerId: { $in: paged.map((u) => u._id) },
          status: 'Available',
        },
      },
      { $group: { _id: '$ownerId', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.map((c) => [c._id.toString(), c.count]));
    for (const item of paged) {
      item.availableBooksCount = countMap.get(item._id.toString()) || 0;
    }
  }

  return {
    items: paged,
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

async function assertNoActiveTransactions(userId) {
  const activeCount = await BorrowTransaction.countDocuments({
    $or: [{ ownerId: userId }, { borrowerId: userId }],
    status: { $in: ACTIVE_TRANSACTION_STATUSES },
  });
  if (activeCount > 0) {
    throw new AppError(
      409,
      'Resolve all active reservations and borrowed books before deactivating or deleting your account.',
      'ACTIVE_TRANSACTIONS_BLOCK'
    );
  }
}

export async function deactivateUserAccount(userId, password) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user || user.accountStatus !== 'active') {
    throw new AppError(404, 'User not found', 'USER_NOT_FOUND');
  }

  const matches = await bcrypt.compare(password, user.passwordHash);
  if (!matches) {
    throw new AppError(401, 'Password is incorrect', 'INVALID_CREDENTIALS');
  }

  await assertNoActiveTransactions(userId);

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      user.accountStatus = 'deactivated';
      user.refreshTokenVersion += 1;
      await user.save({ session });

      await Book.updateMany(
        { ownerId: userId, status: 'Available' },
        { $set: { status: 'Inactive' } },
        { session }
      );

      await Request.updateMany(
        { requesterId: userId, status: 'Pending' },
        {
          $set: {
            status: 'Cancelled',
            isActive: false,
            respondedAt: new Date(),
            closureReason: 'Requester account deactivated',
          },
        },
        { session }
      );
    });
  } finally {
    await session.endSession();
  }
}

export async function deleteUserAccount(userId, password) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user || user.accountStatus === 'deleted') {
    throw new AppError(404, 'User not found', 'USER_NOT_FOUND');
  }

  const matches = await bcrypt.compare(password, user.passwordHash);
  if (!matches) {
    throw new AppError(401, 'Password is incorrect', 'INVALID_CREDENTIALS');
  }

  await assertNoActiveTransactions(userId);

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      user.accountStatus = 'deleted';
      user.fullName = 'Deleted User';
      user.email = `deleted_${user._id}@bookmate.invalid`;
      user.phone = null;
      user.whatsappNumber = null;
      user.profileImage = { url: null, publicId: null };
      user.location = undefined;
      user.refreshTokenVersion += 1;
      await user.save({ session });

      await Book.updateMany(
        { ownerId: userId, status: 'Available' },
        { $set: { status: 'Inactive' } },
        { session }
      );

      await Request.updateMany(
        {
          $or: [{ requesterId: userId }, { ownerId: userId }],
          status: 'Pending',
        },
        {
          $set: {
            status: 'Cancelled',
            isActive: false,
            respondedAt: new Date(),
            closureReason: 'Account deleted',
          },
        },
        { session }
      );
    });
  } finally {
    await session.endSession();
  }
}
