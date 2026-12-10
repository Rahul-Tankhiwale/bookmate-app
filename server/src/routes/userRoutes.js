import { Router } from 'express';
import * as userController from '../controllers/userController.js';
import { optionalAuth, requireAuth } from '../middleware/authMiddleware.js';
import { uploadSingleImage } from '../middleware/uploadMiddleware.js';
import { validateObjectId, validateRequest } from '../middleware/validateMiddleware.js';
import { updateLocationSchema } from '../validators/locationValidators.js';
import {
  changePasswordSchema,
  deactivateAccountSchema,
  deleteAccountSchema,
  updateProfileSchema,
} from '../validators/userValidators.js';

const router = Router();

router.get('/:id/reviews', validateObjectId('id'), userController.getUserReviews);
router.get('/:id/shelf', optionalAuth, validateObjectId('id'), userController.getReaderShelf);

router.use(requireAuth);

router.get('/me', userController.getMe);
router.get('/me/impact', userController.getMyImpact);
router.get('/local-readers', userController.getLocalReaders);
router.patch(
  '/me',
  uploadSingleImage('profileImage'),
  validateRequest(updateProfileSchema),
  userController.updateMe
);
router.patch('/me/password', validateRequest(changePasswordSchema), userController.changePassword);
router.put('/me/location', validateRequest(updateLocationSchema), userController.updateMyLocation);
router.patch('/me/deactivate', validateRequest(deactivateAccountSchema), userController.deactivateMe);
router.delete('/me', validateRequest(deleteAccountSchema), userController.deleteMe);

export default router;
