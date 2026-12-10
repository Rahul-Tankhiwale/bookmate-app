import { Router } from 'express';
import * as requestController from '../controllers/requestController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validateObjectId, validateRequest } from '../middleware/validateMiddleware.js';
import {
  createRequestSchema,
  rejectOrCancelRequestSchema,
} from '../validators/requestValidators.js';

const router = Router();

router.use(requireAuth);

router.post('/', validateRequest(createRequestSchema), requestController.createRequest);
router.get('/sent', requestController.getSentRequests);
router.get('/incoming', requestController.getIncomingRequests);
router.patch('/:id/accept', validateObjectId('id'), requestController.acceptRequest);
router.patch(
  '/:id/reject',
  validateObjectId('id'),
  validateRequest(rejectOrCancelRequestSchema),
  requestController.rejectRequest
);
router.patch(
  '/:id/cancel',
  validateObjectId('id'),
  validateRequest(rejectOrCancelRequestSchema),
  requestController.cancelRequest
);

export default router;
