import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

const shouldSkip = () => env.NODE_ENV === 'test' && process.env.ENABLE_RATE_LIMIT_IN_TEST !== 'true';
const isProd = env.NODE_ENV === 'production';

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProd ? 25 : 500,
  standardHeaders: true,
  legacyHeaders: false,
  skip: shouldSkip,
  message: {
    success: false,
    code: 'RATE_LIMITED',
    message: 'Too many authentication attempts. Please try again in 15 minutes.',
    errors: [],
  },
});

export const geocodeLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: isProd ? 30 : 500,
  standardHeaders: true,
  legacyHeaders: false,
  skip: shouldSkip,
  message: {
    success: false,
    code: 'GEOCODE_RATE_LIMITED',
    message: 'Too many location lookup requests. Please try again later.',
    errors: [],
  },
});

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProd ? 600 : 5000,
  standardHeaders: true,
  legacyHeaders: false,
  skip: shouldSkip,
  message: {
    success: false,
    code: 'RATE_LIMITED',
    message: 'Too many requests. Please slow down.',
    errors: [],
  },
});

export const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: isProd ? 5 : 200,
  standardHeaders: true,
  legacyHeaders: false,
  skip: shouldSkip,
  message: {
    success: false,
    code: 'CONTACT_RATE_LIMITED',
    message: 'Too many contact submissions. Please try again later.',
    errors: [],
  },
});

export const aiLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: isProd ? 20 : 200,
  standardHeaders: true,
  legacyHeaders: false,
  skip: shouldSkip,
  message: {
    success: false,
    code: 'AI_RATE_LIMITED',
    message: 'Too many AI overview requests right now. Please try again in an hour.',
    errors: [],
  },
});

export const chatLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProd ? 30 : 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: shouldSkip,
  message: {
    success: false,
    code: 'CHAT_RATE_LIMITED',
    message: 'Too many support chat messages. Please wait a few minutes before sending more.',
    errors: [],
  },
});
