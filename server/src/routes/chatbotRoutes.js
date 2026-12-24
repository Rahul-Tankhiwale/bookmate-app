import { Router } from 'express';
import * as chatbotController from '../controllers/chatbotController.js';
import { optionalAuth } from '../middleware/authMiddleware.js';
import { chatLimiter } from '../middleware/rateLimitMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import { askChatbotSchema } from '../validators/chatbotValidators.js';

const router = Router();

router.get('/suggestions', chatbotController.getSuggestions);
router.post(
  '/ask',
  optionalAuth,
  chatLimiter,
  validateRequest(askChatbotSchema),
  chatbotController.askChatbot
);

export default router;
