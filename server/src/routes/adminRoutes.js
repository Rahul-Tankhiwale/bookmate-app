import { Router } from 'express';
import { z } from 'zod';
import * as adminController from '../controllers/adminController.js';
import { requireAdmin, requireAuth } from '../middleware/authMiddleware.js';
import { validateObjectId, validateRequest } from '../middleware/validateMiddleware.js';
import { DISPUTE_STATUSES } from '../models/Dispute.js';

const router = Router();

const moderateDisputeSchema = {
  body: z.object({
    status: z.enum(DISPUTE_STATUSES),
    resolutionNotes: z.string().trim().min(3, 'Resolution notes must be at least 3 chars').max(1000),
    suspendReportedUser: z.boolean().optional().default(false),
    suspensionReason: z.string().trim().max(300).optional().default(''),
    bookStatusOverride: z.enum(['Available', 'Inactive']).optional(),
  }),
};

const updateUserStatusSchema = {
  body: z.object({
    status: z.enum(['active', 'suspended']),
    reason: z.string().trim().max(300).optional().default(''),
  }),
};

router.use(requireAuth, requireAdmin);

router.get('/disputes', adminController.getDisputes);
router.patch(
  '/disputes/:id',
  validateObjectId('id'),
  validateRequest(moderateDisputeSchema),
  adminController.moderateDispute
);
router.get('/users', adminController.getUsers);
router.patch(
  '/users/:id/status',
  validateObjectId('id'),
  validateRequest(updateUserStatusSchema),
  adminController.updateUserStatus
);

export default router;
