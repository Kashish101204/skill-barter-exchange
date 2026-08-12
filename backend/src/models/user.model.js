/**
 * Thin data-access layer for the `users` table.
 * We're intentionally NOT using an ORM for Milestone 1 - plain
 * parameterized SQL keeps the schema/queries transparent while the
 * project is small. If the domain grows, this file is the natural
 * place to swap in Prisma/Knex without touching controllers.
 */
const pool = require('../config/db');

async function createUser({ fullName, email, passwordHash }) {
  const { rows } = await pool.query(
    `INSERT INTO users (full_name, email, password_hash)
     VALUES ($1, $2, $3)
     RETURNING id, full_name, email, role, is_email_verified, created_at`,
    [fullName, email, passwordHash]
  );
  return rows[0];
}

async function findUserByEmail(email) {
  const { rows } = await pool.query(
    `SELECT * FROM users WHERE email = $1`,
    [email]
  );
  return rows[0] || null;
}

async function findUserById(id) {
  const { rows } = await pool.query(
    `SELECT id, full_name, email, role, is_email_verified, is_active,
            rating_average, rating_count, created_at
     FROM users WHERE id = $1`,
    [id]
  );
  return rows[0] || null;
}

module.exports = { createUser, findUserByEmail, findUserById };
