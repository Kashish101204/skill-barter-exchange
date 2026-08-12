/**
 * Runs after a route's express-validator chain. If any rule failed,
 * it short-circuits with a 422 and a clean list of field errors instead
 * of letting the controller ever see invalid input.
 */
const { validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

function validate(req, res, next) {
  const errors = validationResult(req);
  if (errors.isEmpty()) return next();

  const details = errors.array().map((e) => ({
    field: e.path,
    message: e.msg,
  }));

  next(new ApiError(422, 'Validation failed', details));
}

module.exports = validate;
