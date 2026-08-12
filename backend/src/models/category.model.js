/**
 * Categories are seeded in schema.sql and rarely change, so this is a
 * deliberately tiny read-only data-access module (no create/update -
 * category management is an admin concern for a later milestone).
 */
const pool = require('../config/db');

async function listCategories() {
  const { rows } = await pool.query(
    `SELECT id, name, slug FROM skill_categories ORDER BY name ASC`
  );
  return rows;
}

async function categoryExists(categoryId) {
  const { rows } = await pool.query(
    `SELECT 1 FROM skill_categories WHERE id = $1`,
    [categoryId]
  );
  return rows.length > 0;
}

module.exports = { listCategories, categoryExists };
