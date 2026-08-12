const { body, param, query } = require('express-validator');

const ALLOWED_STATUSES = ['pending', 'accepted', 'rejected', 'cancelled', 'countered', 'completed'];
const ALLOWED_BOXES = ['sent', 'received', 'all'];

const createRequestValidator = [
  body('offeredSkillId')
    .notEmpty().withMessage('offeredSkillId is required')
    .isUUID().withMessage('offeredSkillId must be a valid id'),

  body('requestedSkillId')
    .notEmpty().withMessage('requestedSkillId is required')
    .isUUID().withMessage('requestedSkillId must be a valid id'),

  body('message')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 1000 }).withMessage('Message must be under 1000 characters'),
];

const counterRequestValidator = createRequestValidator;

const requestIdParamValidator = [
  param('id').isUUID().withMessage('Invalid request id'),
];

const listRequestsValidator = [
  query('box').optional().isIn(ALLOWED_BOXES),
  query('status').optional().isIn(ALLOWED_STATUSES),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 50 }),
];

module.exports = {
  createRequestValidator,
  counterRequestValidator,
  requestIdParamValidator,
  listRequestsValidator,
  ALLOWED_STATUSES,
  ALLOWED_BOXES,
};
