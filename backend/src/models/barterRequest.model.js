const pool = require('../config/db');
const ApiError = require('../utils/ApiError');
const { createNotification } = require('./notification.model');

const REQUEST_COLUMNS = `
  br.id, br.requester_id, br.recipient_id, br.offered_skill_id, br.requested_skill_id,
  br.parent_request_id, br.status, br.message,
  br.requester_confirmed, br.recipient_confirmed,
  br.created_at, br.updated_at,
  requester.full_name  AS requester_name,
  recipient.full_name  AS recipient_name,
  offered.title        AS offered_skill_title,
  offered.level        AS offered_skill_level,
  requested.title      AS requested_skill_title,
  requested.level      AS requested_skill_level
`;

const REQUEST_JOINS = `
  FROM barter_requests br
  JOIN users  requester ON requester.id = br.requester_id
  JOIN users  recipient ON recipient.id = br.recipient_id
  JOIN skills offered   ON offered.id   = br.offered_skill_id
  JOIN skills requested ON requested.id = br.requested_skill_id
`;

/**
 * Terminal / transient rules for the request state machine. Centralized
 * here so every transition function checks against the same source of
 * truth instead of re-deriving allowed transitions ad hoc.
 */
const ALLOWED_TRANSITIONS = {
  pending: ['accepted', 'rejected', 'cancelled', 'countered'],
  accepted: ['completed', 'cancelled'],
  rejected: [],
  cancelled: [],
  countered: [],
  completed: [],
};

function assertTransition(current, next) {
  if (!ALLOWED_TRANSITIONS[current]?.includes(next)) {
    throw new ApiError(409, `Cannot move a request from "${current}" to "${next}"`);
  }
}

// Maps a status transition to the notification the OTHER participant
// (not the one performing the action) should receive.
const TRANSITION_NOTIFICATION = {
  accepted: { type: 'request_accepted', title: 'Request accepted', message: 'accepted your barter request' },
  rejected: { type: 'request_rejected', title: 'Request rejected', message: 'declined your barter request' },
  cancelled: { type: 'request_cancelled', title: 'Request cancelled', message: 'cancelled a barter request' },
};

// ---------------------------------------------------------------------
// Reads (no transaction needed - single SELECT, no mutation)
// ---------------------------------------------------------------------

async function findRequestById(id) {
  const { rows } = await pool.query(
    `SELECT ${REQUEST_COLUMNS} ${REQUEST_JOINS} WHERE br.id = $1`,
    [id]
  );
  return rows[0] || null;
}

async function listRequestsForUser(userId, { box = 'all', status, page = 1, limit = 10 }) {
  const conditions = [];
  const params = [];

  if (box === 'sent') {
    params.push(userId);
    conditions.push(`br.requester_id = $${params.length}`);
  } else if (box === 'received') {
    params.push(userId);
    conditions.push(`br.recipient_id = $${params.length}`);
  } else {
    params.push(userId);
    conditions.push(`(br.requester_id = $${params.length} OR br.recipient_id = $${params.length})`);
  }

  if (status) {
    params.push(status);
    conditions.push(`br.status = $${params.length}`);
  }

  const whereClause = conditions.join(' AND ');
  const offset = (page - 1) * limit;

  params.push(limit);
  const limitIdx = params.length;
  params.push(offset);
  const offsetIdx = params.length;

  const listQuery = `
    SELECT ${REQUEST_COLUMNS} ${REQUEST_JOINS}
    WHERE ${whereClause}
    ORDER BY br.created_at DESC
    LIMIT $${limitIdx} OFFSET $${offsetIdx}
  `;
  const countQuery = `SELECT COUNT(*)::int AS total FROM barter_requests br WHERE ${whereClause}`;
  const countParams = params.slice(0, params.length - 2);

  const [listResult, countResult] = await Promise.all([
    pool.query(listQuery, params),
    pool.query(countQuery, countParams),
  ]);

  const total = countResult.rows[0].total;
  return {
    requests: listResult.rows,
    pagination: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) },
  };
}

/**
 * Powers the dashboard tabs (pending / accepted / completed / cancelled)
 * with a single GROUP BY query instead of four separate COUNT queries.
 */
async function getDashboardSummary(userId) {
  const { rows } = await pool.query(
    `SELECT status, COUNT(*)::int AS count
     FROM barter_requests
     WHERE requester_id = $1 OR recipient_id = $1
     GROUP BY status`,
    [userId]
  );

  const summary = { pending: 0, accepted: 0, rejected: 0, cancelled: 0, countered: 0, completed: 0 };
  rows.forEach((r) => { summary[r.status] = r.count; });
  return summary;
}

// ---------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------

/**
 * Creating a request now involves two writes (the request itself, plus
 * a notification for the recipient), so - unlike Milestone 3, where a
 * single INSERT was atomic on its own - this now needs an explicit
 * transaction: we never want a "phantom" request that exists but never
 * notified anyone, or a notification for a request that failed to save.
 */
async function createBarterRequest({ requesterId, recipientId, offeredSkillId, requestedSkillId, message }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows } = await client.query(
      `INSERT INTO barter_requests (requester_id, recipient_id, offered_skill_id, requested_skill_id, message)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
      [requesterId, recipientId, offeredSkillId, requestedSkillId, message || null]
    );
    const requestId = rows[0].id;

    const { rows: requesterRows } = await client.query(`SELECT full_name FROM users WHERE id = $1`, [requesterId]);

    await createNotification(client, {
      userId: recipientId,
      type: 'request_received',
      title: 'New barter request',
      message: `${requesterRows[0]?.full_name || 'Someone'} wants to trade skills with you`,
      relatedRequestId: requestId,
    });

    await client.query('COMMIT');
    return findRequestById(requestId);
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') {
      throw new ApiError(409, 'You already have a pending request for this skill');
    }
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Generic transactional status transition, used by accept/reject/cancel.
 *
 * Why a transaction + SELECT ... FOR UPDATE here:
 * Two requests could hit "accept" and "cancel" on the same row at the
 * nearly the same moment (e.g. the recipient accepts right as the
 * requester cancels). Without locking, both could read status='pending'
 * before either writes, and both writes would "succeed" - leaving the
 * row in whichever state wrote last, silently discarding one user's
 * action (a classic lost-update race condition).
 *
 * FOR UPDATE locks the row the instant we read it; the second
 * transaction blocks until the first COMMITs, then re-reads the
 * now-updated status and correctly gets rejected by assertTransition.
 * This is Isolation (the "I" in ACID) enforced explicitly rather than
 * hoping the default isolation level saves us.
 */
async function transitionStatus(id, callerId, { nextStatus, requireRole }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows } = await client.query(
      `SELECT * FROM barter_requests WHERE id = $1 FOR UPDATE`,
      [id]
    );
    const current = rows[0];
    if (!current) {
      throw new ApiError(404, 'Barter request not found');
    }

    const isRequester = current.requester_id === callerId;
    const isRecipient = current.recipient_id === callerId;
    if (!isRequester && !isRecipient) {
      throw new ApiError(403, 'You are not a participant in this request');
    }
    if (requireRole === 'recipient' && !isRecipient) {
      throw new ApiError(403, 'Only the recipient can perform this action');
    }
    if (requireRole === 'requester' && !isRequester) {
      throw new ApiError(403, 'Only the requester can perform this action');
    }

    assertTransition(current.status, nextStatus);

    const { rows: updatedRows } = await client.query(
      `UPDATE barter_requests SET status = $2 WHERE id = $1 RETURNING id`,
      [id, nextStatus]
    );

    const notif = TRANSITION_NOTIFICATION[nextStatus];
    if (notif) {
      const recipientOfNotification = callerId === current.requester_id ? current.recipient_id : current.requester_id;
      const { rows: callerRows } = await client.query(`SELECT full_name FROM users WHERE id = $1`, [callerId]);
      await createNotification(client, {
        userId: recipientOfNotification,
        type: notif.type,
        title: notif.title,
        message: `${callerRows[0]?.full_name || 'Someone'} ${notif.message}`,
        relatedRequestId: id,
      });
    }

    await client.query('COMMIT');
    return findRequestById(updatedRows[0].id);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

const acceptRequest = (id, callerId) =>
  transitionStatus(id, callerId, { nextStatus: 'accepted', requireRole: 'recipient' });

const rejectRequest = (id, callerId) =>
  transitionStatus(id, callerId, { nextStatus: 'rejected', requireRole: 'recipient' });

/**
 * Either the requester (cancelling their own pending ask) or either
 * party (backing out of an already-accepted trade) can cancel - unlike
 * accept/reject, this doesn't require a specific role, only that the
 * transition itself (pending|accepted -> cancelled) is legal.
 */
const cancelRequest = (id, callerId) =>
  transitionStatus(id, callerId, { nextStatus: 'cancelled', requireRole: null });

/**
 * Counter-offer: two writes that must succeed or fail together -
 * (1) mark the original request 'countered', (2) insert the new
 * proposal with requester/recipient roles flipped. If step 2 failed
 * after step 1 committed, we'd have a request marked "countered" with
 * no actual counter-proposal - a permanently broken, undiscoverable
 * state. Wrapping both in one transaction is Atomicity (the "A" in
 * ACID): the database guarantees it's all-or-nothing.
 */
async function counterRequest(id, callerId, { offeredSkillId, requestedSkillId, message }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows } = await client.query(
      `SELECT * FROM barter_requests WHERE id = $1 FOR UPDATE`,
      [id]
    );
    const original = rows[0];
    if (!original) throw new ApiError(404, 'Barter request not found');
    if (original.recipient_id !== callerId) {
      throw new ApiError(403, 'Only the recipient can counter-offer');
    }
    assertTransition(original.status, 'countered');

    await client.query(
      `UPDATE barter_requests SET status = 'countered' WHERE id = $1`,
      [id]
    );

    const { rows: counterRows } = await client.query(
      `INSERT INTO barter_requests
         (requester_id, recipient_id, offered_skill_id, requested_skill_id, message, parent_request_id)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [
        original.recipient_id,   // roles flip: original recipient is now proposing
        original.requester_id,
        offeredSkillId,
        requestedSkillId,
        message || null,
        original.id,
      ]
    );

    const { rows: callerRows } = await client.query(`SELECT full_name FROM users WHERE id = $1`, [callerId]);
    await createNotification(client, {
      userId: original.requester_id,
      type: 'request_countered',
      title: 'Counter-offer received',
      message: `${callerRows[0]?.full_name || 'Someone'} proposed different terms for your request`,
      relatedRequestId: counterRows[0].id,
    });

    await client.query('COMMIT');
    return findRequestById(counterRows[0].id);
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') {
      throw new ApiError(409, 'A pending request already exists for that skill');
    }
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Two-sided completion. Each call sets only the caller's own flag; the
 * status only flips to 'completed' once BOTH flags are true. Locking
 * the row (FOR UPDATE) prevents a race where both participants confirm
 * within milliseconds of each other and each transaction reads the
 * other's flag as still-false, both writing 'completed' independently
 * but neither seeing the other's confirmation reflected first (still
 * correct here since either order converges on the same end state, but
 * locking keeps the confirmed-flags read-then-write atomic and avoids
 * any lost update if this logic grows more complex later, e.g. ratings).
 */
async function confirmCompletion(id, callerId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows } = await client.query(
      `SELECT * FROM barter_requests WHERE id = $1 FOR UPDATE`,
      [id]
    );
    const current = rows[0];
    if (!current) throw new ApiError(404, 'Barter request not found');

    const isRequester = current.requester_id === callerId;
    const isRecipient = current.recipient_id === callerId;
    if (!isRequester && !isRecipient) {
      throw new ApiError(403, 'You are not a participant in this request');
    }
    if (current.status !== 'accepted') {
      throw new ApiError(409, `Cannot confirm completion of a request with status "${current.status}"`);
    }

    const requesterConfirmed = isRequester ? true : current.requester_confirmed;
    const recipientConfirmed = isRecipient ? true : current.recipient_confirmed;
    const bothConfirmed = requesterConfirmed && recipientConfirmed;

    const { rows: updatedRows } = await client.query(
      `UPDATE barter_requests
       SET requester_confirmed = $2,
           recipient_confirmed = $3,
           status = CASE WHEN $4 THEN 'completed' ELSE status END
       WHERE id = $1
       RETURNING id`,
      [id, requesterConfirmed, recipientConfirmed, bothConfirmed]
    );

    const otherPartyId = isRequester ? current.recipient_id : current.requester_id;
    if (bothConfirmed) {
      // Both sides now know it's done - notify both, not just the second confirmer.
      await createNotification(client, {
        userId: current.requester_id,
        type: 'request_completed',
        title: 'Trade completed',
        message: 'Both sides confirmed this trade is complete. You can now leave a review.',
        relatedRequestId: id,
      });
      await createNotification(client, {
        userId: current.recipient_id,
        type: 'request_completed',
        title: 'Trade completed',
        message: 'Both sides confirmed this trade is complete. You can now leave a review.',
        relatedRequestId: id,
      });
    } else {
      await createNotification(client, {
        userId: otherPartyId,
        type: 'request_completed',
        title: 'Waiting on your confirmation',
        message: 'The other party marked your trade as complete - confirm it on your end too.',
        relatedRequestId: id,
      });
    }

    await client.query('COMMIT');
    return findRequestById(updatedRows[0].id);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  createBarterRequest,
  findRequestById,
  listRequestsForUser,
  getDashboardSummary,
  acceptRequest,
  rejectRequest,
  cancelRequest,
  counterRequest,
  confirmCompletion,
};
