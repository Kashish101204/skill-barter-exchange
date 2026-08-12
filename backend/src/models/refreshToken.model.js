/**
 * Data-access layer for refresh_tokens.
 *
 * We store a SHA-256 hash of the refresh token (not the raw token, and
 * not a bcrypt hash - we need a fast deterministic lookup by value,
 * which bcrypt's random salting doesn't allow). This means even a DB
 * leak doesn't hand out usable refresh tokens.
 */
const crypto = require('crypto');
const pool = require('../config/db');

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

async function storeRefreshToken({ userId, token, userAgent, ipAddress, expiresAt }) {
  const tokenHash = hashToken(token);
  await pool.query(
    `INSERT INTO refresh_tokens (user_id, token_hash, user_agent, ip_address, expires_at)
     VALUES ($1, $2, $3, $4, $5)`,
    [userId, tokenHash, userAgent || null, ipAddress || null, expiresAt]
  );
}

async function findValidRefreshToken(token) {
  const tokenHash = hashToken(token);
  const { rows } = await pool.query(
    `SELECT * FROM refresh_tokens
     WHERE token_hash = $1 AND revoked = FALSE AND expires_at > now()`,
    [tokenHash]
  );
  return rows[0] || null;
}

async function revokeRefreshToken(token) {
  const tokenHash = hashToken(token);
  await pool.query(
    `UPDATE refresh_tokens SET revoked = TRUE WHERE token_hash = $1`,
    [tokenHash]
  );
}

async function revokeAllUserTokens(userId) {
  await pool.query(
    `UPDATE refresh_tokens SET revoked = TRUE WHERE user_id = $1`,
    [userId]
  );
}

module.exports = {
  storeRefreshToken,
  findValidRefreshToken,
  revokeRefreshToken,
  revokeAllUserTokens,
};
