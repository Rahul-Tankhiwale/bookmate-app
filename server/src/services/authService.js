import bcrypt from 'bcryptjs';
import { isCloudinaryConfigured, uploadImageBuffer } from '../config/cloudinary.js';
import { env } from '../config/env.js';
import { assertValidImageMagicBytes } from '../middleware/uploadMiddleware.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import {
  generateRandomTokenHex,
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/tokenUtils.js';
import { buildNotificationEmailHtml, escapeHtml, sendTransactionalEmail } from './emailService.js';
import { normalizeLocationFields, tryGeocodeLocation } from './geocodeService.js';

function isBootstrapAdminEmail(email) {
  if (!env.ADMIN_EMAILS) return false;
  const list = env.ADMIN_EMAILS.split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(String(email || '').trim().toLowerCase());
}

export async function registerUser(
  { fullName, email, password, whatsappNumber, country, state, city, pinCode },
  profileImageFile = null
) {
  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError(409, 'An account with this email already exists.', 'DUPLICATE_EMAIL');
  }

  let profileImage = { url: null, publicId: null };
  if (profileImageFile) {
    assertValidImageMagicBytes(profileImageFile.buffer);
    if (!isCloudinaryConfigured) {
      throw new AppError(
        503,
        'Image upload service is not configured. Register without a profile picture or configure Cloudinary.',
        'UPLOAD_UNAVAILABLE'
      );
    }
    profileImage = await uploadImageBuffer(profileImageFile.buffer, 'bookmate/avatars');
  }

  const normalized = normalizeLocationFields({ country, state, city, pinCode });
  const resolvedGeo = await tryGeocodeLocation({ country, state, city, pinCode });

  const locationData = {
    pinCode: normalized.pinCode,
    city: normalized.city,
    state: normalized.state,
    country: normalized.country,
    cityLower: normalized.cityLower,
    stateLower: normalized.stateLower,
    countryLower: normalized.countryLower,
    ...(resolvedGeo?.coordinates
      ? { geo: { type: 'Point', coordinates: resolvedGeo.coordinates } }
      : {}),
    updatedAt: new Date(),
  };

  const passwordHash = await bcrypt.hash(password, env.BCRYPT_SALT_ROUNDS);
  const rawVerifyToken = generateRandomTokenHex(24);

  const user = await User.create({
    fullName,
    email,
    passwordHash,
    whatsappNumber,
    role: isBootstrapAdminEmail(email) ? 'admin' : 'user',
    profileImage,
    location: locationData,
    emailVerificationTokenHash: hashToken(rawVerifyToken),
    emailVerificationExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });

  // Best-effort verification email
  const origin = env.FRONTEND_ORIGIN.split(',')[0].trim();
  const verifyUrl = `${origin}/verify-email?token=${rawVerifyToken}`;
  await sendTransactionalEmail({
    toEmail: user.email,
    toName: user.fullName,
    subject: 'Verify your BookMate account',
    htmlContent: buildNotificationEmailHtml({
      recipientName: user.fullName,
      title: 'Verify Your BookMate Email',
      message: `Welcome to BookMate! Please verify your email address (${user.email}) by clicking the button below.`,
      ctaLabel: 'Verify Email',
      ctaUrl: verifyUrl,
    }),
  });

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);

  return {
    user: user.toSafeJSON(),
    accessToken,
    refreshToken,
  };
}

export async function loginUser({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  if (user.accountStatus === 'suspended') {
    throw new AppError(
      403,
      user.suspensionReason
        ? `Your account has been suspended: ${user.suspensionReason}`
        : 'Your account has been suspended due to policy or dispute violations.',
      'ACCOUNT_SUSPENDED'
    );
  }

  if (user.accountStatus !== 'active') {
    throw new AppError(403, 'Account is deactivated or deleted', 'ACCOUNT_INACTIVE');
  }

  const matches = await bcrypt.compare(password, user.passwordHash);
  if (!matches) {
    throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  if (user.role !== 'admin' && isBootstrapAdminEmail(user.email)) {
    user.role = 'admin';
    await user.save();
  }

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);

  return {
    user: user.toSafeJSON(),
    accessToken,
    refreshToken,
  };
}

export async function refreshUserSession(refreshToken) {
  if (!refreshToken) {
    throw new AppError(401, 'Refresh token missing', 'REFRESH_REQUIRED');
  }

  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw new AppError(401, 'Invalid or expired refresh token', 'INVALID_REFRESH_TOKEN');
  }

  const user = await User.findById(payload.sub);
  if (!user || user.accountStatus !== 'active') {
    throw new AppError(401, 'Account unavailable', 'ACCOUNT_INACTIVE');
  }

  if ((payload.tokenVersion ?? 0) !== (user.refreshTokenVersion ?? 0)) {
    throw new AppError(401, 'Session revoked', 'TOKEN_REVOKED');
  }

  return {
    accessToken: signAccessToken(user),
    user: user.toSafeJSON(),
  };
}

export async function requestPasswordReset(email) {
  const user = await User.findOne({ email, accountStatus: 'active' });
  if (!user) {
    // Generic response prevents email enumeration
    return { message: 'If an account with that email exists, a reset link has been sent.' };
  }

  const rawToken = generateRandomTokenHex(24);
  user.passwordResetTokenHash = hashToken(rawToken);
  user.passwordResetExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
  await user.save();

  const origin = env.FRONTEND_ORIGIN.split(',')[0].trim();
  const resetUrl = `${origin}/reset-password?token=${rawToken}`;
  const htmlContent = buildNotificationEmailHtml({
    recipientName: user.fullName,
    title: 'Reset Your BookMate Password',
    message: `We received a request to reset your password. Use the button below within 15 minutes, or copy this link into your browser: ${escapeHtml(resetUrl)}`,
    ctaLabel: 'Reset Password',
    ctaUrl: resetUrl,
  });

  const emailRes = await sendTransactionalEmail({
    toEmail: user.email,
    toName: user.fullName,
    subject: 'BookMate Password Reset (Valid 15 Minutes)',
    htmlContent,
  });

  if (env.NODE_ENV === 'development') {
    console.log(`[BookMate Password Reset -> ${user.email}] ${resetUrl} (sent=${emailRes.sent})`);
  }

  return {
    message: 'If an account with that email exists, a reset link has been sent.',
    // Returned in test env only so automated tests can verify reset flow without external SMTP
    ...(env.NODE_ENV === 'test' ? { testResetToken: rawToken } : {}),
  };
}

export async function resetPassword({ token, newPassword }) {
  const tokenHash = hashToken(token);
  const user = await User.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpiresAt: { $gt: new Date() },
    accountStatus: 'active',
  }).select('+passwordHash');

  if (!user) {
    throw new AppError(400, 'Reset token is invalid or has expired', 'INVALID_RESET_TOKEN');
  }

  user.passwordHash = await bcrypt.hash(newPassword, env.BCRYPT_SALT_ROUNDS);
  user.passwordResetTokenHash = null;
  user.passwordResetExpiresAt = null;
  user.refreshTokenVersion += 1;
  await user.save();
}

export async function verifyEmailToken(token) {
  const tokenHash = hashToken(token);
  const user = await User.findOne({
    emailVerificationTokenHash: tokenHash,
    emailVerificationExpiresAt: { $gt: new Date() },
  });

  if (!user) {
    throw new AppError(400, 'Verification token is invalid or expired', 'INVALID_VERIFICATION_TOKEN');
  }

  user.isEmailVerified = true;
  user.emailVerificationTokenHash = null;
  user.emailVerificationExpiresAt = null;
  await user.save();
}

export async function resendVerificationEmail(userId) {
  const user = await User.findById(userId);
  if (!user || user.accountStatus !== 'active') {
    throw new AppError(404, 'User not found', 'USER_NOT_FOUND');
  }
  if (user.isEmailVerified) {
    return { alreadyVerified: true, message: 'Your email address is already verified.' };
  }

  const rawVerifyToken = generateRandomTokenHex(24);
  user.emailVerificationTokenHash = hashToken(rawVerifyToken);
  user.emailVerificationExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await user.save();

  const origin = env.FRONTEND_ORIGIN.split(',')[0].trim();
  const verifyUrl = `${origin}/verify-email?token=${rawVerifyToken}`;
  await sendTransactionalEmail({
    toEmail: user.email,
    toName: user.fullName,
    subject: 'Verify your BookMate account',
    htmlContent: buildNotificationEmailHtml({
      recipientName: user.fullName,
      title: 'Verify Your BookMate Email',
      message: `Please verify your email address (${user.email}) by clicking the button below.`,
      ctaLabel: 'Verify Email',
      ctaUrl: verifyUrl,
    }),
  });

  return {
    alreadyVerified: false,
    message: 'Verification email sent. Check your inbox!',
    ...(env.NODE_ENV === 'test' ? { testVerifyToken: rawVerifyToken } : {}),
  };
}

export async function logoutUser(userId) {
  await User.findByIdAndUpdate(userId, { $inc: { refreshTokenVersion: 1 } });
}
