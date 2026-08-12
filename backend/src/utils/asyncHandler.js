/**
 * Wraps an async Express route handler so any rejected promise (thrown
 * error) is forwarded to next(err) automatically, instead of every
 * controller needing its own try/catch. Keeps controllers readable.
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;
