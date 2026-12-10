import * as bookService from '../services/bookService.js';
import * as geocodeService from '../services/geocodeService.js';
import * as reviewService from '../services/reviewService.js';
import * as userService from '../services/userService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { getClearRefreshCookieOptions } from '../utils/tokenUtils.js';

export const getMe = asyncHandler(async (req, res) => {
  const user = await userService.getUserProfile(req.user.id);
  res.status(200).json({ success: true, message: 'Profile fetched', data: { user } });
});

export const getMyImpact = asyncHandler(async (req, res) => {
  const impact = await userService.getUserImpactStats(req.user.id);
  res.status(200).json({ success: true, message: 'Personal impact stats fetched', data: { impact } });
});

export const updateMe = asyncHandler(async (req, res) => {
  const user = await userService.updateUserProfile(req.user.id, req.body, req.file || null);
  res.status(200).json({ success: true, message: 'Profile updated', data: { user } });
});

export const changePassword = asyncHandler(async (req, res) => {
  await userService.changeUserPassword(req.user.id, req.body);
  res.clearCookie('bm_refresh', getClearRefreshCookieOptions());
  res.status(200).json({
    success: true,
    message: 'Password updated successfully. Please log in again.',
    data: {},
  });
});

export const updateMyLocation = asyncHandler(async (req, res) => {
  const result = await userService.updateUserLocation(req.user.id, req.body);
  res.status(200).json({
    success: true,
    message: 'Location updated',
    data: result,
  });
});

export const geocodePin = asyncHandler(async (req, res) => {
  const result = await geocodeService.geocodePinCode(req.body.pinCode);
  res.status(200).json({
    success: true,
    message: 'PIN code resolved',
    data: result,
  });
});

export const getLocalReaders = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(24, Math.max(1, Number(req.query.limit) || 12));
  const scope = ['all', 'same_pin', 'same_city', 'same_state'].includes(req.query.scope)
    ? req.query.scope
    : 'all';

  const result = await userService.getLocalReaderMatches(req.user.id, { scope, page, limit });
  res.status(200).json({
    success: true,
    message: 'Local readers fetched',
    data: { items: result.items },
    meta: result.meta,
  });
});

export const deactivateMe = asyncHandler(async (req, res) => {
  await userService.deactivateUserAccount(req.user.id, req.body.password);
  res.clearCookie('bm_refresh', getClearRefreshCookieOptions());
  res.status(200).json({ success: true, message: 'Account deactivated', data: {} });
});

export const deleteMe = asyncHandler(async (req, res) => {
  await userService.deleteUserAccount(req.user.id, req.body.password);
  res.clearCookie('bm_refresh', getClearRefreshCookieOptions());
  res.status(200).json({ success: true, message: 'Account deleted', data: {} });
});

export const getUserReviews = asyncHandler(async (req, res) => {
  const limit = Math.min(20, Math.max(1, Number(req.query.limit) || 6));
  const result = await reviewService.getUserTrustAndReviews(req.params.id, { limit });
  res.status(200).json({
    success: true,
    message: 'User reviews fetched',
    data: result,
  });
});

export const getReaderShelf = asyncHandler(async (req, res) => {
  const lat = req.query.lat !== undefined ? Number(req.query.lat) : null;
  const lng = req.query.lng !== undefined ? Number(req.query.lng) : null;
  const viewerCoords =
    lat !== null && lng !== null && Number.isFinite(lat) && Number.isFinite(lng)
      ? [lng, lat]
      : null;

  const result = await bookService.getReaderPublicShelf(
    req.params.id,
    viewerCoords,
    req.user || null
  );
  res.status(200).json({
    success: true,
    message: 'Reader shelf fetched',
    data: result,
  });
});
