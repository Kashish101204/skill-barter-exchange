const pool = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const userModel = require('../models/user.model');
const barterRequestModel = require('../models/barterRequest.model');
const notificationModel = require('../models/notification.model');

/**
 * GET /api/users/me/dashboard
 *
 * Aggregates everything the dashboard page needs - profile, skill
 * counts, barter status summary, unread notification count - into ONE
 * API call instead of four+ separate round trips from the frontend.
 * This matters more than it looks: at scale, every extra round trip is
 * another TLS handshake + auth check + network hop the client waits on
 * serially (or has to hand-roll parallelization for). Doing the fan-out
 * to the database HERE, on the server, with Promise.all lets all four
 * queries run concurrently against Postgres (which handles concurrent
 * reads well) while the client makes exactly one request.
 */
const getDashboard = asyncHandler(async (req, res) => {
  const userId = req.user.id;

  const [user, skillCounts, barterSummary, unreadCount] = await Promise.all([
    userModel.findUserById(userId),
    pool.query(
      `SELECT type, COUNT(*)::int AS count
       FROM skills WHERE user_id = $1 AND is_active = TRUE
       GROUP BY type`,
      [userId]
    ),
    barterRequestModel.getDashboardSummary(userId),
    notificationModel.getUnreadCount(userId),
  ]);

  const skills = { offered: 0, wanted: 0 };
  skillCounts.rows.forEach((r) => { skills[r.type] = r.count; });

  res.status(200).json({
    success: true,
    data: {
      user,
      skills,
      barterSummary,
      unreadNotifications: unreadCount,
    },
  });
});

module.exports = { getDashboard };
