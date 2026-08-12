const asyncHandler = require('../utils/asyncHandler');
const notificationModel = require('../models/notification.model');

const listNotifications = asyncHandler(async (req, res) => {
  const { unreadOnly, page = 1, limit = 20 } = req.query;
  const result = await notificationModel.listNotifications(req.user.id, {
    unreadOnly: unreadOnly === 'true',
    page: Number(page),
    limit: Number(limit),
  });
  res.status(200).json({ success: true, data: result });
});

const getUnreadCount = asyncHandler(async (req, res) => {
  const count = await notificationModel.getUnreadCount(req.user.id);
  res.status(200).json({ success: true, data: { count } });
});

const markAsRead = asyncHandler(async (req, res) => {
  await notificationModel.markAsRead(req.params.id, req.user.id);
  res.status(200).json({ success: true, message: 'Notification marked as read' });
});

const markAllAsRead = asyncHandler(async (req, res) => {
  await notificationModel.markAllAsRead(req.user.id);
  res.status(200).json({ success: true, message: 'All notifications marked as read' });
});

module.exports = { listNotifications, getUnreadCount, markAsRead, markAllAsRead };
