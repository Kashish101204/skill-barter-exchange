/**
 * Validation chains for skill creation/update and for the browse/search
 * query string. Kept separate from routes/controllers for the same
 * reason as auth.validators.js: reusable, testable, and it keeps
 * controllers free of "is this input even well-formed" logic.
 */
const { body, param, query } = require('express-validator');

const ALLOWED_TYPES = ['offered', 'wanted'];
const ALLOWED_LEVELS = ['beginner', 'intermediate', 'advanced', 'expert'];

const createSkillValidator = [
  body('title')
    .trim()
    .notEmpty().withMessage('Title is required')
    .isLength({ min: 3, max: 120 }).withMessage('Title must be 3-120 characters'),

  body('description')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 2000 }).withMessage('Description must be under 2000 characters'),

  body('categoryId')
    .notEmpty().withMessage('Category is required')
    .isInt({ min: 1 }).withMessage('Category must be a valid category id'),

  body('type')
    .notEmpty().withMessage('Type is required')
    .isIn(ALLOWED_TYPES).withMessage(`Type must be one of: ${ALLOWED_TYPES.join(', ')}`),

  body('level')
    .optional()
    .isIn(ALLOWED_LEVELS).withMessage(`Level must be one of: ${ALLOWED_LEVELS.join(', ')}`),
];

// Same rules as create, but every field is optional since PATCH/PUT
// updates may only touch one field at a time.
const updateSkillValidator = [
  body('title')
    .optional()
    .trim()
    .isLength({ min: 3, max: 120 }).withMessage('Title must be 3-120 characters'),

  body('description')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 2000 }).withMessage('Description must be under 2000 characters'),

  body('categoryId')
    .optional()
    .isInt({ min: 1 }).withMessage('Category must be a valid category id'),

  body('type')
    .optional()
    .isIn(ALLOWED_TYPES).withMessage(`Type must be one of: ${ALLOWED_TYPES.join(', ')}`),

  body('level')
    .optional()
    .isIn(ALLOWED_LEVELS).withMessage(`Level must be one of: ${ALLOWED_LEVELS.join(', ')}`),

  body('isActive')
    .optional()
    .isBoolean().withMessage('isActive must be true or false'),
];

const skillIdParamValidator = [
  param('id').isUUID().withMessage('Invalid skill id'),
];

const userIdParamValidator = [
  param('userId').isUUID().withMessage('Invalid user id'),
];

const browseSkillsValidator = [
  query('type').optional().isIn(ALLOWED_TYPES),
  query('level').optional().isIn(ALLOWED_LEVELS),
  query('categoryId').optional().isInt({ min: 1 }),
  query('search').optional().trim().isLength({ max: 200 }),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 50 }),
  query('userId').optional().isUUID(),
];

module.exports = {
  createSkillValidator,
  updateSkillValidator,
  skillIdParamValidator,
  userIdParamValidator,
  browseSkillsValidator,
  ALLOWED_TYPES,
  ALLOWED_LEVELS,
};
