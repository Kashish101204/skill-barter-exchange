/**
 * A small typed error so controllers can `throw new ApiError(409, 'Email already in use')`
 * and the central error handler knows exactly what HTTP status + message to send,
 * instead of every controller crafting its own res.status().json() error response.
 */
class ApiError extends Error {
  constructor(statusCode, message, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = ApiError;
