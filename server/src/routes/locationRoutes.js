import { Router } from 'express';
import * as userController from '../controllers/userController.js';
import { geocodeLimiter } from '../middleware/rateLimitMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import { geocodePinSchema } from '../validators/locationValidators.js';

const router = Router();

router.post(
  '/geocode-pin',
  geocodeLimiter,
  validateRequest(geocodePinSchema),
  userController.geocodePin
);

export default router;
