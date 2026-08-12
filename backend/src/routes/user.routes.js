/**
 * User profile + dashboard-summary routes.
 */
const express = require('express');
const router = express.Router();
const { param } = require('express-validator');
const { protect } = require('../middleware/auth.middleware');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const userModel = require('../models/user.model');
const { getDashboard } = require('../controllers/user.controller');

// Static path registered before the dynamic `/:id` route, same reason
// as skill.routes.js - otherwise "me" would be parsed as a user id.
router.get('/me/dashboard', protect, getDashboard);

router.get(
  '/:id',
  [param('id').isUUID().withMessage('Invalid user id')],
  validate,
  asyncHandler(async (req, res) => {
    const user = await userModel.findUserById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.json({ success: true, data: { user } });
  })
);

module.exports = router;
