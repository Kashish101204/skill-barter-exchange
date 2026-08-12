/**
 * Tiny migration runner for Milestone 1.
 * Later milestones can replace this with node-pg-migrate, but for now
 * this simply executes schema.sql against DATABASE_URL idempotently
 * (every statement uses IF NOT EXISTS / CREATE OR REPLACE).
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const pool = require('../config/db');

async function migrate() {
  const sqlPath = path.join(__dirname, 'schema.sql');
  const sql = fs.readFileSync(sqlPath, 'utf-8');

  console.log('Running migration: schema.sql ...');
  try {
    await pool.query(sql);
    console.log('Migration completed successfully.');
  } catch (err) {
    console.error('Migration failed:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

migrate();
