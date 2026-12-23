import { Router } from 'express';
import * as bookController from '../controllers/bookController.js';
import { optionalAuth, requireAuth } from '../middleware/authMiddleware.js';
import { aiLimiter } from '../middleware/rateLimitMiddleware.js';
import { uploadSingleImage } from '../middleware/uploadMiddleware.js';
import { validateObjectId, validateRequest } from '../middleware/validateMiddleware.js';
import {
  checkDuplicateBookSchema,
  createBookSchema,
  discoverBooksSchema,
  updateBookSchema,
  updateBookStatusSchema,
} from '../validators/bookValidators.js';

const router = Router();

router.get(
  '/discover',
  optionalAuth,
  validateRequest(discoverBooksSchema),
  bookController.discoverBooks
);
router.get('/isbn/:isbn', requireAuth, bookController.lookupIsbn);
router.post(
  '/scan-cover',
  requireAuth,
  aiLimiter,
  uploadSingleImage('coverImage'),
  bookController.scanCover
);
router.get('/my-library', requireAuth, bookController.getMyLibrary);
router.get(
  '/check-duplicate',
  requireAuth,
  validateRequest(checkDuplicateBookSchema),
  bookController.checkDuplicate
);
router.post(
  '/',
  requireAuth,
  uploadSingleImage('coverImage'),
  validateRequest(createBookSchema),
  bookController.createBook
);
router.get('/:id', optionalAuth, validateObjectId('id'), bookController.getBookById);
router.post(
  '/:id/ai-overview',
  optionalAuth,
  aiLimiter,
  validateObjectId('id'),
  bookController.getAiOverview
);
router.patch(
  '/:id',
  requireAuth,
  validateObjectId('id'),
  uploadSingleImage('coverImage'),
  validateRequest(updateBookSchema),
  bookController.updateBook
);
router.patch(
  '/:id/status',
  requireAuth,
  validateObjectId('id'),
  validateRequest(updateBookStatusSchema),
  bookController.updateBookStatus
);
router.delete('/:id', requireAuth, validateObjectId('id'), bookController.deleteBook);

export default router;
