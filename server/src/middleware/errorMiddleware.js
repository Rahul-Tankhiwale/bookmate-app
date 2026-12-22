import multer from 'multer';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

export function notFoundHandler(req, _res, next) {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`, 'ROUTE_NOT_FOUND'));
}

export function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || 500;
  let code = err.code || 'INTERNAL_SERVER_ERROR';
  let message = err.message || 'An unexpected error occurred';
  let errors = err.errors || [];

  if (err instanceof multer.MulterError) {
    statusCode = 400;
    code = 'UPLOAD_ERROR';
    message = err.code === 'LIMIT_FILE_SIZE' ? 'Image size must not exceed 2 MB' : err.message;
  } else if (err.name === 'CastError') {
    statusCode = 400;
    code = 'INVALID_IDENTIFIER';
    message = 'Invalid resource identifier';
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    errors = Object.values(err.errors).map((e) => ({ path: e.path, message: e.message }));
    message = 'Validation failed';
  } else if (err.code === 11000) {
    statusCode = 409;
    code = 'DUPLICATE_RESOURCE';
    const dupFields = Object.keys(err.keyPattern || {});
    message = dupFields.includes('email')
      ? 'An account with this email already exists.'
      : 'A conflicting active record already exists.';
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    statusCode = 401;
    code = err.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN';
    message = err.name === 'TokenExpiredError' ? 'Token expired' : 'Invalid token';
  }

  if (statusCode >= 500 && env.NODE_ENV !== 'test') {
    console.error('[BookMate Server Error]', err);
  }

  if (statusCode >= 500 && env.NODE_ENV === 'production' && !err.isOperational) {
    message = 'Internal server error. Please try again later.';
    errors = [];
  }

  res.status(statusCode).json({
    success: false,
    code,
    message,
    errors,
  });
}
