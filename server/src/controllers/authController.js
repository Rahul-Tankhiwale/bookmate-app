import { env } from '../config/env.js';
import * as authService from '../services/authService.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { getClearRefreshCookieOptions, getRefreshCookieOptions } from '../utils/tokenUtils.js';

export const register = asyncHandler(async (req, res) => {
  const result = await authService.registerUser(req.body, req.file || null);
  res.cookie('bm_refresh', result.refreshToken, getRefreshCookieOptions());
  res.status(201).json({
    success: true,
    message: 'Registration successful',
    data: { user: result.user, accessToken: result.accessToken },
  });
});

export const login = asyncHandler(async (req, res) => {
  const result = await authService.loginUser(req.body);
  res.cookie('bm_refresh', result.refreshToken, getRefreshCookieOptions());
  res.status(200).json({
    success: true,
    message: 'Login successful',
    data: { user: result.user, accessToken: result.accessToken },
  });
});

export const refresh = asyncHandler(async (req, res) => {
  if (env.NODE_ENV === 'production') {
    const allowedOrigins = env.FRONTEND_ORIGIN.split(',').map((s) => s.trim());
    const reqOrigin = req.get('origin');
    const requestedWith = req.get('x-requested-with');
    if ((reqOrigin && !allowedOrigins.includes(reqOrigin)) || requestedWith !== 'BookMate-Client') {
      throw new AppError(403, 'Cross-site refresh request blocked', 'CSRF_BLOCKED');
    }
  }
  const token = req.cookies?.bm_refresh;
  const result = await authService.refreshUserSession(token);
  res.status(200).json({
    success: true,
    message: 'Session refreshed',
    data: result,
  });
});

export const logout = asyncHandler(async (req, res) => {
  await authService.logoutUser(req.user.id);
  res.clearCookie('bm_refresh', getClearRefreshCookieOptions());
  res.status(200).json({
    success: true,
    message: 'Logged out successfully',
    data: {},
  });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const result = await authService.requestPasswordReset(req.body.email);
  res.status(200).json({
    success: true,
    message: result.message,
    data: result.testResetToken ? { testResetToken: result.testResetToken } : {},
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  await authService.resetPassword(req.body);
  res.status(200).json({
    success: true,
    message: 'Password reset successful. Please log in with your new password.',
    data: {},
  });
});

export const verifyEmail = asyncHandler(async (req, res) => {
  await authService.verifyEmailToken(req.body.token);
  res.status(200).json({
    success: true,
    message: 'Email verified successfully',
    data: {},
  });
});

export const resendVerification = asyncHandler(async (req, res) => {
  const result = await authService.resendVerificationEmail(req.user.id);
  res.status(200).json({
    success: true,
    message: result.message,
    data: {
      alreadyVerified: result.alreadyVerified,
      ...(result.testVerifyToken ? { testVerifyToken: result.testVerifyToken } : {}),
    },
  });
});
