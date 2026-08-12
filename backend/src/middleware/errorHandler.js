/**
 * Single place where every error in the app ends up (thrown ApiErrors,
 * unexpected exceptions, DB errors). Guarantees the frontend always
 * receives the same JSON error shape:
 *   { success: false, message: string, details?: any }
 */
const ApiError = require('../utils/ApiError');

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let { statusCode, message, details } = err;

  // Postgres unique violation (e.g. duplicate email) surfaces here if a
  // controller didn't pre-check it - fail safe instead of leaking a 500.
  if (err.code === '23505') {
    statusCode = 409;
    message = 'A record with this value already exists';
  }

  // Foreign key RESTRICT violation - e.g. trying to delete a skill that
  // a live barter_requests row still references.
  if (err.code === '23503') {
    statusCode = 409;
    message = 'This action is blocked because another record still references it';
  }

  if (!(err instanceof ApiError) && !statusCode) {
    statusCode = 500;
    message = process.env.NODE_ENV === 'production'
      ? 'Something went wrong. Please try again later.'
      : err.message;
  }

  if (statusCode >= 500) {
    console.error(err);
  }

  res.status(statusCode || 500).json({
    success: false,
    message: message || 'Internal server error',
    ...(details ? { details } : {}),
  });
}

module.exports = errorHandler;
