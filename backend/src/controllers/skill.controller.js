const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const skillModel = require('../models/skill.model');
const categoryModel = require('../models/category.model');

/**
 * POST /api/skills
 * Creates a skill owned by the authenticated user. `userId` is always
 * taken from req.user (set by the `protect` middleware), NEVER from the
 * request body - otherwise a user could create skills on someone else's
 * behalf just by passing a different userId in the payload.
 */
const createSkill = asyncHandler(async (req, res) => {
  const { title, description, categoryId, type, level } = req.body;

  const categoryOk = await categoryModel.categoryExists(categoryId);
  if (!categoryOk) {
    throw new ApiError(422, 'Category does not exist');
  }

  const skill = await skillModel.createSkill({
    userId: req.user.id,
    categoryId,
    title,
    description,
    type,
    level,
  });

  res.status(201).json({ success: true, message: 'Skill created', data: { skill } });
});

/**
 * GET /api/skills
 * Public marketplace browse: search + filters + pagination.
 */
const browseSkills = asyncHandler(async (req, res) => {
  const {
    type,
    level,
    categoryId,
    userId,
    search,
    page = 1,
    limit = 12,
  } = req.query;

  const result = await skillModel.listSkills({
    type,
    level,
    categoryId: categoryId ? Number(categoryId) : undefined,
    userId,
    search,
    page: Number(page),
    limit: Number(limit),
  });

  res.status(200).json({ success: true, data: result });
});

/**
 * GET /api/skills/:id
 */
const getSkill = asyncHandler(async (req, res) => {
  const skill = await skillModel.findSkillById(req.params.id);
  if (!skill) {
    throw new ApiError(404, 'Skill not found');
  }
  res.status(200).json({ success: true, data: { skill } });
});

/**
 * PATCH /api/skills/:id
 * Ownership check happens here (not in the model) so the model stays a
 * dumb data-access layer and all business rules live in the controller.
 */
const updateSkill = asyncHandler(async (req, res) => {
  const existing = await skillModel.findSkillById(req.params.id);
  if (!existing) {
    throw new ApiError(404, 'Skill not found');
  }
  if (existing.user_id !== req.user.id) {
    throw new ApiError(403, 'You can only edit your own skills');
  }

  if (req.body.categoryId) {
    const categoryOk = await categoryModel.categoryExists(req.body.categoryId);
    if (!categoryOk) {
      throw new ApiError(422, 'Category does not exist');
    }
  }

  const updated = await skillModel.updateSkill(req.params.id, req.body);
  res.status(200).json({ success: true, message: 'Skill updated', data: { skill: updated } });
});

/**
 * DELETE /api/skills/:id
 */
const removeSkill = asyncHandler(async (req, res) => {
  const existing = await skillModel.findSkillById(req.params.id);
  if (!existing) {
    throw new ApiError(404, 'Skill not found');
  }
  if (existing.user_id !== req.user.id) {
    throw new ApiError(403, 'You can only delete your own skills');
  }

  await skillModel.deleteSkill(req.params.id);
  res.status(200).json({ success: true, message: 'Skill deleted' });
});

/**
 * GET /api/skills/categories
 */
const getCategories = asyncHandler(async (req, res) => {
  const categories = await categoryModel.listCategories();
  res.status(200).json({ success: true, data: { categories } });
});

/**
 * GET /api/skills/user/:userId
 * Powers the profile page: this user's offered vs wanted skills.
 */
const getSkillsByUser = asyncHandler(async (req, res) => {
  const result = await skillModel.listSkillsByUser(req.params.userId);
  res.status(200).json({ success: true, data: result });
});

module.exports = {
  createSkill,
  browseSkills,
  getSkill,
  updateSkill,
  removeSkill,
  getCategories,
  getSkillsByUser,
};
