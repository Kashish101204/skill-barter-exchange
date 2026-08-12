const { body, param, query } = require('express-validator');

const createReviewValidator = [
  body('barterRequestId')
    .notEmpty().withMessage('barterRequestId is required')
    .isUUID().withMessage('barterRequestId must be a valid id'),

  body('rating')
    .notEmpty().withMessage('Rating is required')
    .isInt({ min: 1, max: 5 }).withMessage('Rating must be an integer from 1 to 5'),

  body('comment')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 1000 }).withMessage('Comment must be under 1000 characters'),
];

const userIdParamValidator = [
  param('userId').isUUID().withMessage('Invalid user id'),
];

const listReviewsValidator = [
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 50 }),
];

module.exports = { createReviewValidator, userIdParamValidator, listReviewsValidator };
