import { createHash } from 'crypto';
import mongoose from 'mongoose';
import {
  deleteImageByPublicId,
  isCloudinaryConfigured,
  uploadImageBuffer,
} from '../config/cloudinary.js';
import { Book } from '../models/Book.js';
import { ACTIVE_TRANSACTION_STATUSES, BorrowTransaction } from '../models/BorrowTransaction.js';
import { Request } from '../models/Request.js';
import { Review } from '../models/Review.js';
import { User } from '../models/User.js';
import { assertValidImageMagicBytes } from '../middleware/uploadMiddleware.js';
import { AppError } from '../utils/AppError.js';
import { findBestDuplicateMatch, getEquivalentIsbns } from '../utils/bookDuplicateUtils.js';
import {
  computeLocationMatch,
  formatApproximateArea,
  geocodePinCode,
  normalizeLocationFields,
} from './geocodeService.js';
import { createNotificationSafe } from './notificationService.js';
import { normalizeTrustStats } from './reviewService.js';
import { expireStaleReservations } from './transactionService.js';

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Generates a deterministic, privacy-safe blurred neighborhood zone center (~200–550m offset,
 * 900m display circle) so exact home coordinates are never exposed or averageable across calls.
 */
export function buildApproximateZone(coordinates, seedId = 'bookmate') {
  if (!Array.isArray(coordinates) || coordinates.length !== 2) return null;
  const [lng, lat] = coordinates;
  if (typeof lat !== 'number' || typeof lng !== 'number') return null;

  const gridKey = `${String(seedId)}:${Math.round(lat * 100)}:${Math.round(lng * 100)}`;
  const digest = createHash('sha256').update(gridKey).digest();

  const latSign = digest[0] % 2 === 0 ? 1 : -1;
  const lngSign = digest[1] % 2 === 0 ? 1 : -1;
  const latDelta = latSign * (0.002 + (digest[2] / 255) * 0.0025);
  const lngDelta = lngSign * (0.002 + (digest[3] / 255) * 0.0025);

  const blurredLat = Number(Math.max(-89.9, Math.min(89.9, lat + latDelta)).toFixed(3));
  const blurredLng = Number(Math.max(-179.9, Math.min(179.9, lng + lngDelta)).toFixed(3));

  return {
    lat: blurredLat,
    lng: blurredLng,
    radiusMeters: 900,
  };
}

function haversineKm([lng1, lat1], [lng2, lat2]) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const dist = 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(dist * 10) / 10;
}

export async function findOwnDuplicate(ownerId, { isbn = '', title = '', author = '', excludeBookId } = {}) {
  const eqIsbns = getEquivalentIsbns(isbn);
  const cleanTitle = String(title || '').trim();
  const cleanAuthor = String(author || '').trim();

  if (eqIsbns.length === 0 && (!cleanTitle || !cleanAuthor)) {
    return {
      hasDuplicate: false,
      matchReason: null,
      matchMessage: null,
      existingBook: null,
    };
  }

  const ownBooks = await Book.find({ ownerId })
    .select('_id title author isbn condition status listingMode approximateArea coverImage createdAt')
    .lean();

  const matched = findBestDuplicateMatch(ownBooks, {
    isbn,
    title: cleanTitle,
    author: cleanAuthor,
    excludeBookId,
  });

  if (!matched) {
    return {
      hasDuplicate: false,
      matchReason: null,
      matchMessage: null,
      existingBook: null,
    };
  }

  const { book: existingBook, matchReason } = matched;
  let matchMessage;

  if (existingBook.status === 'Inactive') {
    matchMessage = `You already have "${existingBook.title}" (${existingBook.condition}) marked as Inactive in your library. Reactivate it in 1 click instead of creating a duplicate listing.`;
  } else if (matchReason === 'isbn') {
    matchMessage = `You already have an active (${existingBook.status}) listing matching ISBN ${isbn || existingBook.isbn} ("${existingBook.title}").`;
  } else if (matchReason === 'title_author_fuzzy') {
    matchMessage = `Looks very similar to "${existingBook.title}" by ${existingBook.author} (currently ${existingBook.status} in your library).`;
  } else {
    matchMessage = `You already have "${existingBook.title}" by ${existingBook.author} (${existingBook.status}) in your library.`;
  }

  return {
    hasDuplicate: true,
    matchReason,
    matchMessage,
    existingBook,
  };
}

export async function createBook(ownerId, payload, coverFile = null) {
  const owner = await User.findById(ownerId);
  if (!owner || owner.accountStatus !== 'active') {
    throw new AppError(404, 'Owner account not found', 'USER_NOT_FOUND');
  }

  const hasGeo = owner.location?.geo?.coordinates?.length === 2;
  const hasAddress = Boolean(owner.location?.pinCode && owner.location?.city && owner.location?.state);
  if (!hasGeo && !hasAddress) {
    throw new AppError(
      400,
      'Please set your location (PIN code or GPS) before listing a book.',
      'LOCATION_REQUIRED'
    );
  }

  // Per-owner duplicate book warning (ISBN-10/13, normalized Title+Author, and Inactive copies)
  if (!payload.confirmDuplicateIsbn && !payload.confirmDuplicate) {
    const duplicate = await findOwnDuplicate(ownerId, {
      isbn: payload.isbn || '',
      title: payload.title,
      author: payload.author,
    });

    if (duplicate.hasDuplicate) {
      const { existingBook, matchReason, matchMessage } = duplicate;
      const isActiveIsbnMatch = matchReason === 'isbn' && existingBook.status !== 'Inactive';
      throw new AppError(
        409,
        `${matchMessage} Confirm to list another copy.`,
        isActiveIsbnMatch ? 'DUPLICATE_OWN_ISBN' : 'DUPLICATE_OWN_BOOK',
        [
          {
            field: matchReason === 'isbn' ? 'isbn' : 'title',
            existingBookId: existingBook._id,
            matchReason,
            existingBook,
          },
        ]
      );
    }
  }

  let coverImage = { url: null, publicId: null };
  if (coverFile) {
    assertValidImageMagicBytes(coverFile.buffer);
    if (!isCloudinaryConfigured) {
      throw new AppError(
        503,
        'Image upload service is not configured. Save without a cover image or configure Cloudinary.',
        'UPLOAD_UNAVAILABLE'
      );
    }
    coverImage = await uploadImageBuffer(coverFile.buffer, 'bookmate/covers');
  } else if (payload.coverUrl) {
    coverImage = { url: payload.coverUrl, publicId: null };
  }

  const locationMeta = normalizeLocationFields({
    country: owner.location.country || 'India',
    state: owner.location.state || '',
    city: owner.location.city || '',
    pinCode: owner.location.pinCode || '',
  });

  const approximateArea = formatApproximateArea(
    locationMeta.city,
    locationMeta.state,
    locationMeta.pinCode,
    locationMeta.country
  );

  const book = await Book.create({
    ownerId: owner._id,
    title: payload.title,
    author: payload.author,
    description: payload.description || '',
    category: payload.category,
    isbn: payload.isbn || null,
    coverImage,
    condition: payload.condition,
    listingMode: payload.listingMode || 'both',
    borrowDurationDays: payload.borrowDurationDays || 14,
    status: 'Available',
    ...(hasGeo
      ? {
          location: {
            type: 'Point',
            coordinates: owner.location.geo.coordinates,
          },
        }
      : {}),
    locationMeta,
    approximateArea,
  });

  const safeBook = book.toObject();
  delete safeBook.location;
  return safeBook;
}

export async function getMyLibrary(ownerId, { status, page = 1, limit = 12 }) {
  await expireStaleReservations();

  const filter = { ownerId };
  if (status) {
    filter.status = status;
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Book.find(filter).select('-location').sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Book.countDocuments(filter),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function discoverBooks(query, currentUser = null) {
  await expireStaleReservations();

  let searchCoords = null;
  if (query.lat !== undefined && query.lng !== undefined) {
    searchCoords = [query.lng, query.lat];
  } else if (query.pinCode) {
    const geo = await geocodePinCode(query.pinCode);
    searchCoords = geo.coordinates;
  } else if (currentUser?.location?.geo?.coordinates?.length === 2) {
    searchCoords = currentUser.location.geo.coordinates;
  }

  const matchQuery = { status: 'Available' };
  if (query.category) matchQuery.category = query.category;
  if (query.condition) matchQuery.condition = query.condition;
  if (query.listingMode) {
    matchQuery.listingMode = { $in: [query.listingMode, 'both'] };
  }
  if (query.q) {
    const rx = new RegExp(escapeRegex(query.q), 'i');
    matchQuery.$or = [{ title: rx }, { author: rx }, { isbn: rx }];
  }

  // Exact hierarchical state / city / pinCode matching when requested
  const viewerLoc = currentUser?.location;
  const matchScope = query.matchScope || 'all';
  if (matchScope !== 'all') {
    if (!viewerLoc) {
      return {
        items: [],
        categoryCounts: [],
        searchCenterSet: Boolean(searchCoords),
        meta: { page: query.page, limit: query.limit, total: 0, totalPages: 1 },
      };
    }
    if (viewerLoc.countryLower) {
      matchQuery['locationMeta.countryLower'] = viewerLoc.countryLower;
    }
    if (matchScope === 'same_pin') {
      if (!viewerLoc.pinCode) {
        return {
          items: [],
          categoryCounts: [],
          searchCenterSet: Boolean(searchCoords),
          meta: { page: query.page, limit: query.limit, total: 0, totalPages: 1 },
        };
      }
      matchQuery['locationMeta.pinCode'] = viewerLoc.pinCode;
      if (viewerLoc.stateLower) matchQuery['locationMeta.stateLower'] = viewerLoc.stateLower;
    } else if (matchScope === 'same_city') {
      if (!viewerLoc.cityLower || !viewerLoc.stateLower) {
        return {
          items: [],
          categoryCounts: [],
          searchCenterSet: Boolean(searchCoords),
          meta: { page: query.page, limit: query.limit, total: 0, totalPages: 1 },
        };
      }
      matchQuery['locationMeta.stateLower'] = viewerLoc.stateLower;
      matchQuery['locationMeta.cityLower'] = viewerLoc.cityLower;
    } else if (matchScope === 'same_state') {
      if (!viewerLoc.stateLower) {
        return {
          items: [],
          categoryCounts: [],
          searchCenterSet: Boolean(searchCoords),
          meta: { page: query.page, limit: query.limit, total: 0, totalPages: 1 },
        };
      }
      matchQuery['locationMeta.stateLower'] = viewerLoc.stateLower;
    }
  }

  const skip = (query.page - 1) * query.limit;

  // Use $geoNear when search coordinates exist and user isn't doing a pure non-geo administrative match
  if (searchCoords && matchScope === 'all') {
    const pipeline = [
      {
        $geoNear: {
          near: { type: 'Point', coordinates: searchCoords },
          distanceField: 'distMeters',
          maxDistance: query.radiusKm * 1000,
          spherical: true,
          query: matchQuery,
        },
      },
      ...(query.sort === 'newest' ? [{ $sort: { createdAt: -1 } }] : []),
      {
        $facet: {
          items: [
            { $skip: skip },
            { $limit: query.limit },
            {
              $lookup: {
                from: 'users',
                localField: 'ownerId',
                foreignField: '_id',
                as: 'ownerDoc',
              },
            },
            { $unwind: { path: '$ownerDoc', preserveNullAndEmptyArrays: true } },
            {
              $project: {
                title: 1,
                author: 1,
                description: 1,
                category: 1,
                isbn: 1,
                coverImage: 1,
                condition: 1,
                listingMode: 1,
                borrowDurationDays: 1,
                status: 1,
                approximateArea: 1,
                location: 1,
                locationMeta: 1,
                createdAt: 1,
                ownerId: 1,
                distanceKm: {
                  $round: [{ $divide: ['$distMeters', 1000] }, 1],
                },
                owner: {
                  _id: '$ownerDoc._id',
                  fullName: '$ownerDoc.fullName',
                  profileImage: '$ownerDoc.profileImage',
                  trustStats: '$ownerDoc.trustStats',
                },
              },
            },
          ],
          totalCount: [{ $count: 'count' }],
          categoryCounts: [
            { $group: { _id: '$category', count: { $sum: 1 } } },
            { $sort: { count: -1, _id: 1 } },
          ],
        },
      },
    ];

    const [result] = await Book.aggregate(pipeline);
    const rawItems = result?.items || [];
    const total = result?.totalCount?.[0]?.count || 0;
    const categoryCounts = (result?.categoryCounts || []).map((c) => ({
      category: c._id,
      count: c.count,
    }));
    const items = rawItems.map((b) => {
      const { location, ...safeBook } = b;
      return {
        ...safeBook,
        approximateZone: buildApproximateZone(location?.coordinates, b.ownerId || b._id),
        owner: safeBook.owner
          ? {
              ...safeBook.owner,
              trustStats: normalizeTrustStats(safeBook.owner.trustStats),
            }
          : null,
        locationMatch: computeLocationMatch(viewerLoc, safeBook.locationMeta),
        locationMeta: safeBook.locationMeta
          ? {
              country: safeBook.locationMeta.country || null,
              state: safeBook.locationMeta.state || null,
              city: safeBook.locationMeta.city || null,
              pinCode: safeBook.locationMeta.pinCode || null,
            }
          : null,
      };
    });

    return {
      items,
      categoryCounts,
      searchCenterSet: true,
      searchZone: buildApproximateZone(searchCoords, currentUser?.id || 'search'),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  // Catalog / administrative match query (no $geoNear distance restriction)
  const [items, total, rawCategoryCounts] = await Promise.all([
    Book.find(matchQuery)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(query.limit)
      .populate('ownerId', 'fullName profileImage trustStats')
      .lean(),
    Book.countDocuments(matchQuery),
    Book.aggregate([
      { $match: matchQuery },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
    ]),
  ]);

  return {
    items: items.map((b) => {
      const { location, ...safeBook } = b;
      return {
        ...safeBook,
        approximateZone: buildApproximateZone(
          location?.coordinates,
          b.ownerId?._id || b.ownerId || b._id
        ),
        owner: safeBook.ownerId
          ? {
              _id: safeBook.ownerId._id,
              fullName: safeBook.ownerId.fullName,
              profileImage: safeBook.ownerId.profileImage || null,
              trustStats: normalizeTrustStats(safeBook.ownerId.trustStats),
            }
          : null,
        ownerId: safeBook.ownerId?._id || safeBook.ownerId,
        distanceKm: null,
        locationMatch: computeLocationMatch(viewerLoc, safeBook.locationMeta),
        locationMeta: safeBook.locationMeta
          ? {
              country: safeBook.locationMeta.country || null,
              state: safeBook.locationMeta.state || null,
              city: safeBook.locationMeta.city || null,
              pinCode: safeBook.locationMeta.pinCode || null,
            }
          : null,
      };
    }),
    categoryCounts: rawCategoryCounts.map((c) => ({ category: c._id, count: c.count })),
    searchCenterSet: Boolean(searchCoords),
    searchZone: searchCoords
      ? buildApproximateZone(searchCoords, currentUser?.id || 'search')
      : null,
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getBookById(bookId, viewerCoords = null, currentUser = null) {
  await expireStaleReservations();

  const book = await Book.findById(bookId)
    .populate('ownerId', 'fullName profileImage trustStats')
    .lean();
  if (!book) {
    throw new AppError(404, 'Book not found', 'BOOK_NOT_FOUND');
  }

  const refCoords =
    viewerCoords ||
    (currentUser?.location?.geo?.coordinates?.length === 2
      ? currentUser.location.geo.coordinates
      : null);

  const distanceKm =
    refCoords && book.location?.coordinates?.length === 2
      ? haversineKm(refCoords, book.location.coordinates)
      : null;

  const ownerSummary = book.ownerId
    ? {
        _id: book.ownerId._id,
        fullName: book.ownerId.fullName,
        profileImage: book.ownerId.profileImage || null,
        trustStats: normalizeTrustStats(book.ownerId.trustStats),
      }
    : null;

  // Strip exact coordinates to preserve owner privacy
  const { location: _hiddenLocation, ...safeBook } = book;

  const [activeUserRequest, ownerReviews] = await Promise.all([
    currentUser
      ? Request.findOne({
          bookId,
          requesterId: currentUser.id,
          status: { $in: ['Pending', 'Accepted'] },
        })
          .select('_id status requestType createdAt')
          .lean()
      : null,
    ownerSummary?._id
      ? Review.find({ revieweeId: ownerSummary._id })
          .sort({ createdAt: -1 })
          .limit(5)
          .populate('reviewerId', 'fullName profileImage')
          .populate('bookId', 'title')
          .lean()
      : [],
  ]);

  return {
    ...safeBook,
    ownerId: ownerSummary?._id || book.ownerId,
    owner: ownerSummary,
    ownerReviews,
    distanceKm,
    locationMatch: computeLocationMatch(currentUser?.location, book.locationMeta),
    activeUserRequest,
  };
}

export async function getReaderPublicShelf(readerId, viewerCoords = null, currentUser = null) {
  await expireStaleReservations();

  const reader = await User.findById(readerId)
    .select(
      'fullName profileImage isEmailVerified trustStats accountStatus location.city location.state location.country location.pinCode location.cityLower location.stateLower location.countryLower createdAt'
    )
    .lean();

  if (!reader || reader.accountStatus !== 'active') {
    throw new AppError(404, 'Reader not found', 'USER_NOT_FOUND');
  }

  const refCoords =
    viewerCoords ||
    (currentUser?.location?.geo?.coordinates?.length === 2
      ? currentUser.location.geo.coordinates
      : null);

  const trustStats = normalizeTrustStats(reader.trustStats);
  const ownerSummary = {
    _id: reader._id,
    fullName: reader.fullName,
    profileImage: reader.profileImage || null,
    trustStats,
  };

  const [books, reviews] = await Promise.all([
    Book.find({ ownerId: readerId, status: 'Available' }).sort({ createdAt: -1 }).lean(),
    Review.find({ revieweeId: readerId })
      .sort({ createdAt: -1 })
      .limit(30)
      .populate('reviewerId', 'fullName profileImage')
      .populate('bookId', 'title')
      .lean(),
  ]);

  const availableBooks = books.map((b) => {
    const { location, ...safeBook } = b;
    const distanceKm =
      refCoords && location?.coordinates?.length === 2
        ? haversineKm(refCoords, location.coordinates)
        : null;

    return {
      ...safeBook,
      owner: ownerSummary,
      distanceKm,
      approximateZone: buildApproximateZone(location?.coordinates, reader._id),
      locationMatch: computeLocationMatch(currentUser?.location, safeBook.locationMeta),
      locationMeta: safeBook.locationMeta
        ? {
            country: safeBook.locationMeta.country || null,
            state: safeBook.locationMeta.state || null,
            city: safeBook.locationMeta.city || null,
            pinCode: safeBook.locationMeta.pinCode || null,
          }
        : null,
    };
  });

  const approximateArea = formatApproximateArea(
    reader.location?.city,
    reader.location?.state,
    reader.location?.pinCode
  );

  return {
    reader: {
      _id: reader._id,
      fullName: reader.fullName,
      profileImage: reader.profileImage || null,
      isEmailVerified: Boolean(reader.isEmailVerified),
      memberSince: reader.createdAt,
      approximateArea,
      locationMatch: computeLocationMatch(currentUser?.location, reader.location),
      trustStats,
    },
    availableBooks,
    reviews,
  };
}

export async function updateBook(ownerId, bookId, payload, coverFile = null) {
  const book = await Book.findById(bookId);
  if (!book) {
    throw new AppError(404, 'Book not found', 'BOOK_NOT_FOUND');
  }
  if (book.ownerId.toString() !== ownerId) {
    throw new AppError(403, 'Not authorized to edit this book', 'FORBIDDEN');
  }
  if (['Reserved', 'Borrowed'].includes(book.status)) {
    throw new AppError(
      409,
      'Cannot edit listing while the book is Reserved or Borrowed',
      'BOOK_IN_ACTIVE_TRANSACTION'
    );
  }

  const allowedFields = [
    'title',
    'author',
    'description',
    'category',
    'isbn',
    'condition',
    'listingMode',
    'borrowDurationDays',
  ];
  for (const field of allowedFields) {
    if (payload[field] !== undefined) {
      book[field] = payload[field];
    }
  }

  if (coverFile) {
    assertValidImageMagicBytes(coverFile.buffer);
    if (!isCloudinaryConfigured) {
      throw new AppError(503, 'Image upload service is not configured', 'UPLOAD_UNAVAILABLE');
    }
    const oldPublicId = book.coverImage?.publicId;
    book.coverImage = await uploadImageBuffer(coverFile.buffer, 'bookmate/covers');
    if (oldPublicId) {
      await deleteImageByPublicId(oldPublicId);
    }
  } else if (payload.coverUrl) {
    const oldPublicId = book.coverImage?.publicId;
    book.coverImage = { url: payload.coverUrl, publicId: null };
    if (oldPublicId) {
      await deleteImageByPublicId(oldPublicId);
    }
  }

  await book.save();
  const obj = book.toObject();
  delete obj.location;
  return obj;
}

export async function updateBookStatus(ownerId, bookId, newStatus) {
  const book = await Book.findById(bookId);
  if (!book) {
    throw new AppError(404, 'Book not found', 'BOOK_NOT_FOUND');
  }
  if (book.ownerId.toString() !== ownerId) {
    throw new AppError(403, 'Not authorized to update this book', 'FORBIDDEN');
  }
  if (['Reserved', 'Borrowed'].includes(book.status)) {
    throw new AppError(
      409,
      'Cannot change availability while the book is Reserved or Borrowed',
      'BOOK_IN_ACTIVE_TRANSACTION'
    );
  }

  book.status = newStatus;
  await book.save();

  if (newStatus === 'Inactive') {
    const pendingReqs = await Request.find({ bookId, status: 'Pending' }).lean();
    if (pendingReqs.length > 0) {
      await Request.updateMany(
        { bookId, status: 'Pending' },
        {
          $set: {
            status: 'Cancelled',
            isActive: false,
            respondedAt: new Date(),
            closureReason: 'Book marked inactive by owner',
          },
        }
      );
      await Promise.all(
        pendingReqs.map((r) =>
          createNotificationSafe({
            recipientId: r.requesterId,
            actorId: ownerId,
            type: 'REQUEST_CANCELLED',
            title: 'Book Unavailable',
            message: `"${book.title}" was marked inactive by its owner.`,
            relatedEntity: { entityType: 'Book', entityId: book._id },
          })
        )
      );
    }
  }

  const obj = book.toObject();
  delete obj.location;
  return obj;
}

export async function deleteBook(ownerId, bookId) {
  const book = await Book.findById(bookId);
  if (!book) {
    throw new AppError(404, 'Book not found', 'BOOK_NOT_FOUND');
  }
  if (book.ownerId.toString() !== ownerId) {
    throw new AppError(403, 'Not authorized to delete this book', 'FORBIDDEN');
  }

  const hasActiveTxn = await BorrowTransaction.exists({
    $or: [{ bookId }, { offeredBookId: bookId }],
    status: { $in: ACTIVE_TRANSACTION_STATUSES },
  });
  if (hasActiveTxn) {
    throw new AppError(
      409,
      'Cannot delete a book with an active reservation or borrow transaction',
      'BOOK_IN_ACTIVE_TRANSACTION'
    );
  }

  const pendingReqs = await Request.find({
    $or: [{ bookId }, { offeredBookId: bookId }],
    status: 'Pending',
  }).lean();

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      await Book.deleteOne({ _id: bookId, ownerId }, { session });
      if (pendingReqs.length > 0) {
        await Request.updateMany(
          {
            $or: [{ bookId }, { offeredBookId: bookId }],
            status: 'Pending',
          },
          {
            $set: {
              status: 'Cancelled',
              isActive: false,
              respondedAt: new Date(),
              closureReason: 'Book listing removed by owner',
            },
          },
          { session }
        );
      }
    });
  } finally {
    await session.endSession();
  }

  if (book.coverImage?.publicId) {
    await deleteImageByPublicId(book.coverImage.publicId);
  }

  await Promise.all(
    pendingReqs.map((r) =>
      createNotificationSafe({
        recipientId: r.requesterId,
        actorId: ownerId,
        type: 'REQUEST_CANCELLED',
        title: 'Book Removed',
        message: `"${book.title}" was removed by its owner, so your pending request was closed.`,
        relatedEntity: { entityType: 'Request', entityId: r._id },
      })
    )
  );

  return { cancelledRequestsCount: pendingReqs.length };
}
