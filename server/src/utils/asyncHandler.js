/**
 * Wraps async Express route handlers and forwards rejected promises to errorMiddleware.
 */
export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};
