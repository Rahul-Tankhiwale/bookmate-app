import { Router } from 'express';
import * as authController from '../controllers/authController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { authLimiter } from '../middleware/rateLimitMiddleware.js';
import { uploadSingleImage } from '../middleware/uploadMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from '../validators/authValidators.js';

const router = Router();

router.post(
  '/register',
  authLimiter,
  uploadSingleImage('profileImage'),
  validateRequest(registerSchema),
  authController.register
);
router.post('/login', authLimiter, validateRequest(loginSchema), authController.login);
router.post('/refresh', authController.refresh);
router.post('/logout', requireAuth, authController.logout);
router.post(
  '/forgot-password',
  authLimiter,
  validateRequest(forgotPasswordSchema),
  authController.forgotPassword
);
router.post(
  '/reset-password',
  authLimiter,
  validateRequest(resetPasswordSchema),
  authController.resetPassword
);
router.post(
  '/verify-email',
  authLimiter,
  validateRequest(verifyEmailSchema),
  authController.verifyEmail
);
router.post('/resend-verification', requireAuth, authLimiter, authController.resendVerification);

export default router;
