import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyAccessToken } from '../utils/tokenUtils.js';

/**
 * Requires a valid Bearer JWT and an active user account whose tokenVersion matches.
 */
export const requireAuth = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    throw new AppError(401, 'Authentication required', 'AUTH_REQUIRED');
  }

  const token = authHeader.slice(7).trim();
  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new AppError(401, 'Access token expired', 'TOKEN_EXPIRED');
    }
    throw new AppError(401, 'Invalid authentication token', 'INVALID_TOKEN');
  }

  const user = await User.findById(payload.sub);
  if (!user || user.accountStatus !== 'active') {
    throw new AppError(401, 'Account is inactive or unavailable', 'ACCOUNT_INACTIVE');
  }

  if ((payload.tokenVersion ?? 0) !== (user.refreshTokenVersion ?? 0)) {
    throw new AppError(401, 'Session has been revoked. Please log in again.', 'TOKEN_REVOKED');
  }

  req.user = {
    id: user._id.toString(),
    email: user.email,
    fullName: user.fullName,
    role: user.role || 'user',
    location: user.location,
  };
  req.userDoc = user;
  next();
});

export const requireAdmin = (req, _res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return next(new AppError(403, 'Admin moderation privileges required', 'ADMIN_REQUIRED'));
  }
  return next();
};

/**
 * Attaches req.user if a valid Bearer token is present, otherwise proceeds as guest.
 */
export const optionalAuth = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return next();
  }

  try {
    const token = authHeader.slice(7).trim();
    const payload = verifyAccessToken(token);
    const user = await User.findById(payload.sub);
    if (
      user &&
      user.accountStatus === 'active' &&
      (payload.tokenVersion ?? 0) === (user.refreshTokenVersion ?? 0)
    ) {
      req.user = {
        id: user._id.toString(),
        email: user.email,
        fullName: user.fullName,
        role: user.role || 'user',
        location: user.location,
      };
      req.userDoc = user;
    }
  } catch {
    // Ignore invalid optional token on public routes
  }
  return next();
});
