const express = require('express');
const router = express.Router();

const {
  createSkill,
  browseSkills,
  getSkill,
  updateSkill,
  removeSkill,
  getCategories,
  getSkillsByUser,
} = require('../controllers/skill.controller');

const {
  createSkillValidator,
  updateSkillValidator,
  skillIdParamValidator,
  userIdParamValidator,
  browseSkillsValidator,
} = require('../validators/skill.validators');

const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth.middleware');

// Static/specific paths MUST be registered before the dynamic
// `/:id` route, otherwise Express would try to parse "categories" or
// "user" as a skill UUID and fail the isUUID() validation.
router.get('/categories', getCategories);
router.get('/user/:userId', userIdParamValidator, validate, getSkillsByUser);

router.get('/', browseSkillsValidator, validate, browseSkills);
router.post('/', protect, createSkillValidator, validate, createSkill);

router.get('/:id', skillIdParamValidator, validate, getSkill);
router.patch('/:id', protect, skillIdParamValidator, updateSkillValidator, validate, updateSkill);
router.delete('/:id', protect, skillIdParamValidator, validate, removeSkill);

module.exports = router;
