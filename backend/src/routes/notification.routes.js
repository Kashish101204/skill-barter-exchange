const express = require('express');
const router = express.Router();
const { param, query } = require('express-validator');

const {
  listNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
} = require('../controllers/notification.controller');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth.middleware');

// All notification routes are private - they're always "my notifications".
router.use(protect);

router.get(
  '/unread-count',
  getUnreadCount
);

router.get(
  '/',
  [query('page').optional().isInt({ min: 1 }), query('limit').optional().isInt({ min: 1, max: 50 })],
  validate,
  listNotifications
);

router.patch('/read-all', markAllAsRead);

router.patch(
  '/:id/read',
  [param('id').isUUID().withMessage('Invalid notification id')],
  validate,
  markAsRead
);

module.exports = router;
