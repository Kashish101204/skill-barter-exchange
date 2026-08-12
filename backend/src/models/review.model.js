const pool = require('../config/db');
const ApiError = require('../utils/ApiError');
const { createNotification } = require('./notification.model');

const REVIEW_COLUMNS = `
  r.id, r.barter_request_id, r.reviewer_id, r.reviewee_id, r.rating, r.comment, r.created_at,
  reviewer.full_name AS reviewer_name
`;

async function listReviewsForUser(userId, { page = 1, limit = 10 }) {
  const offset = (page - 1) * limit;
  const [listResult, countResult] = await Promise.all([
    pool.query(
      `SELECT ${REVIEW_COLUMNS}
       FROM reviews r
       JOIN users reviewer ON reviewer.id = r.reviewer_id
       WHERE r.reviewee_id = $1
       ORDER BY r.created_at DESC
       LIMIT $2 OFFSET $3`,
      [userId, limit, offset]
    ),
    pool.query(`SELECT COUNT(*)::int AS total FROM reviews WHERE reviewee_id = $1`, [userId]),
  ]);

  const total = countResult.rows[0].total;
  return {
    reviews: listResult.rows,
    pagination: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) },
  };
}

async function findReviewByRequestAndReviewer(barterRequestId, reviewerId) {
  const { rows } = await pool.query(
    `SELECT id FROM reviews WHERE barter_request_id = $1 AND reviewer_id = $2`,
    [barterRequestId, reviewerId]
  );
  return rows[0] || null;
}

/**
 * Two writes that must be atomic: the review itself, plus the
 * notification to the reviewee. Also relies on row-locking the parent
 * barter_requests row (FOR UPDATE) purely to serialize concurrent
 * review submissions for the same trade consistently with how every
 * other barter_requests mutation in this codebase behaves - even
 * though reviews don't change the request's own columns, reading it
 * under lock keeps this function's behavior consistent with the rest
 * of the state-transition code the reviewer of this codebase will
 * already recognize.
 */
async function createReview({ barterRequestId, reviewerId, rating, comment }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows: requestRows } = await client.query(
      `SELECT * FROM barter_requests WHERE id = $1 FOR UPDATE`,
      [barterRequestId]
    );
    const request = requestRows[0];
    if (!request) throw new ApiError(404, 'Barter request not found');

    const isRequester = request.requester_id === reviewerId;
    const isRecipient = request.recipient_id === reviewerId;
    if (!isRequester && !isRecipient) {
      throw new ApiError(403, 'You are not a participant in this trade');
    }
    if (request.status !== 'completed') {
      throw new ApiError(409, 'You can only review a completed trade');
    }

    const revieweeId = isRequester ? request.recipient_id : request.requester_id;

    let reviewId;
    try {
      const { rows } = await client.query(
        `INSERT INTO reviews (barter_request_id, reviewer_id, reviewee_id, rating, comment)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id`,
        [barterRequestId, reviewerId, revieweeId, rating, comment || null]
      );
      reviewId = rows[0].id;
    } catch (err) {
      if (err.code === '23505') {
        throw new ApiError(409, 'You already reviewed this trade');
      }
      throw err;
    }

    const { rows: reviewerRows } = await client.query(`SELECT full_name FROM users WHERE id = $1`, [reviewerId]);

    await createNotification(client, {
      userId: revieweeId,
      type: 'review_received',
      title: 'New review received',
      message: `${reviewerRows[0]?.full_name || 'Someone'} left you a ${rating}-star review`,
      relatedRequestId: barterRequestId,
      relatedReviewId: reviewId,
    });

    await client.query('COMMIT');

    const { rows: finalRows } = await pool.query(
      `SELECT ${REVIEW_COLUMNS} FROM reviews r JOIN users reviewer ON reviewer.id = r.reviewer_id WHERE r.id = $1`,
      [reviewId]
    );
    return finalRows[0];
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { listReviewsForUser, findReviewByRequestAndReviewer, createReview };
