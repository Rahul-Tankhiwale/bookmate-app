import { Router } from 'express';
import * as disputeController from '../controllers/disputeController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { uploadMultipleImages } from '../middleware/uploadMiddleware.js';
import { validateObjectId, validateRequest } from '../middleware/validateMiddleware.js';
import { createDisputeSchema, resolveDisputeSchema } from '../validators/disputeValidators.js';

const router = Router();

router.use(requireAuth);

router.post(
  '/',
  uploadMultipleImages('evidenceImages', 3),
  validateRequest(createDisputeSchema),
  disputeController.createDispute
);
router.get('/', disputeController.getDisputes);
router.patch(
  '/:id/resolve',
  validateObjectId('id'),
  validateRequest(resolveDisputeSchema),
  disputeController.resolveDispute
);

export default router;
