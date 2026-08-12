/**
 * Centralized PostgreSQL connection pool.
 *
 * Why a single shared Pool instead of opening a client per request?
 * - Connection setup is expensive; the pool re-uses TCP connections.
 * - Railway (and most managed Postgres providers) caps concurrent
 *   connections, so a pool with a sane max keeps us under that limit.
 *
 * Every other file (controllers, migrate.js) imports THIS module rather
 * than creating its own `new Pool()`. That's the whole point of putting
 * it in /config: one source of truth for how we talk to the database.
 */
const { Pool } = require('pg');

const isProduction = process.env.NODE_ENV === 'production';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // Railway's managed Postgres requires SSL in production but local
  // Postgres during development usually does not support it.
  ssl: isProduction || process.env.PGSSL === 'true'
    ? { rejectUnauthorized: false }
    : false,
  max: 10, // max simultaneous clients in the pool
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => {
  // Fired for errors on idle clients (e.g. the DB restarted).
  // We log instead of crashing the whole process.
  console.error('Unexpected PostgreSQL pool error:', err);
});

module.exports = pool;
