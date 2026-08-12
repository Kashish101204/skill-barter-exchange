const pool = require('../config/db');

/**
 * Called from WITHIN an existing transaction's client (see
 * barterRequest.model.js and review.model.js) so notification creation
 * commits or rolls back together with the action that caused it - a
 * user should never see "your request was accepted" persisted if the
 * accept itself somehow failed to commit, or vice versa.
 *
 * `client` defaults to the shared pool for call sites that aren't
 * already inside a transaction (none currently, but keeps this
 * function reusable either way).
 */
async function createNotification(clientOrPool, { userId, type, title, message, relatedRequestId, relatedReviewId }) {
  await (clientOrPool || pool).query(
    `INSERT INTO notifications (user_id, type, title, message, related_request_id, related_review_id)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [userId, type, title, message || null, relatedRequestId || null, relatedReviewId || null]
  );
}

async function listNotifications(userId, { unreadOnly = false, page = 1, limit = 20 }) {
  const conditions = ['user_id = $1'];
  const params = [userId];

  if (unreadOnly) {
    conditions.push('is_read = FALSE');
  }

  const whereClause = conditions.join(' AND ');
  const offset = (page - 1) * limit;
  params.push(limit, offset);

  const { rows } = await pool.query(
    `SELECT id, type, title, message, related_request_id, related_review_id, is_read, created_at
     FROM notifications
     WHERE ${whereClause}
     ORDER BY created_at DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  const { rows: countRows } = await pool.query(
    `SELECT COUNT(*)::int AS total FROM notifications WHERE ${whereClause}`,
    params.slice(0, params.length - 2)
  );

  const total = countRows[0].total;
  return {
    notifications: rows,
    pagination: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) },
  };
}

async function getUnreadCount(userId) {
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS count FROM notifications WHERE user_id = $1 AND is_read = FALSE`,
    [userId]
  );
  return rows[0].count;
}

async function markAsRead(id, userId) {
  const { rows } = await pool.query(
    `UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2 RETURNING id`,
    [id, userId]
  );
  return rows.length > 0;
}

async function markAllAsRead(userId) {
  await pool.query(
    `UPDATE notifications SET is_read = TRUE WHERE user_id = $1 AND is_read = FALSE`,
    [userId]
  );
}

module.exports = {
  createNotification,
  listNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
};
