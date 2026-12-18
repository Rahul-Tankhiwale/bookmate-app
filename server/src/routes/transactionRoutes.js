import { Router } from 'express';
import * as transactionController from '../controllers/transactionController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validateObjectId, validateRequest } from '../middleware/validateMiddleware.js';
import {
  cancelReservationSchema,
  createReviewSchema,
  handoverSchema,
  returnNotesSchema,
} from '../validators/transactionValidators.js';

const router = Router();

router.use(requireAuth);

router.get('/', transactionController.getTransactions);
router.get('/:id', validateObjectId('id'), transactionController.getTransactionById);
router.patch(
  '/:id/handover',
  validateObjectId('id'),
  validateRequest(handoverSchema),
  transactionController.confirmHandover
);
router.patch(
  '/:id/initiate-return',
  validateObjectId('id'),
  validateRequest(returnNotesSchema),
  transactionController.initiateReturn
);
router.patch(
  '/:id/confirm-return',
  validateObjectId('id'),
  validateRequest(returnNotesSchema),
  transactionController.confirmReturn
);
router.patch(
  '/:id/cancel-reservation',
  validateObjectId('id'),
  validateRequest(cancelReservationSchema),
  transactionController.cancelReservation
);
router.post(
  '/:id/reviews',
  validateObjectId('id'),
  validateRequest(createReviewSchema),
  transactionController.createReview
);

export default router;
