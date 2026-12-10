import mongoose from 'mongoose';
import { AppError } from '../utils/AppError.js';

/**
 * Validates req.body, req.query, and/or req.params using Zod schemas.
 */
export function validateRequest(schemas) {
  return (req, _res, next) => {
    const errors = [];

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) {
        errors.push(...result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })));
      } else {
        req.params = result.data;
      }
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (!result.success) {
        errors.push(...result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })));
      } else {
        req.validatedQuery = result.data;
      }
    }

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body);
      if (!result.success) {
        errors.push(...result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })));
      } else {
        req.body = result.data;
      }
    }

    if (errors.length > 0) {
      const detail = errors.map((e) => (e.path ? `${e.path}: ${e.message}` : e.message)).join('; ');
      return next(new AppError(400, `Validation failed — ${detail}`, 'VALIDATION_ERROR', errors));
    }
    return next();
  };
}

/**
 * Rejects malformed MongoDB ObjectIds cleanly before querying Mongoose.
 */
export function validateObjectId(paramName = 'id') {
  return (req, _res, next) => {
    const value = req.params[paramName];
    if (!mongoose.Types.ObjectId.isValid(value)) {
      return next(new AppError(400, `Invalid ${paramName} identifier`, 'INVALID_OBJECT_ID'));
    }
    return next();
  };
}
