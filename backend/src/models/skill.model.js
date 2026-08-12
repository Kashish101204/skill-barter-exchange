/**
 * Data-access layer for `skills`. All list/browse queries are built
 * dynamically but SAFELY - every value goes through a parameterized
 * placeholder ($1, $2...), never string-concatenated into the SQL, so
 * this module is immune to SQL injection regardless of what the query
 * string contains.
 */
const pool = require('../config/db');

const SKILL_COLUMNS = `
  s.id, s.user_id, s.category_id, s.title, s.description, s.type,
  s.level, s.is_active, s.created_at, s.updated_at,
  c.name AS category_name, c.slug AS category_slug,
  u.full_name AS owner_name
`;

async function createSkill({ userId, categoryId, title, description, type, level }) {
  const { rows } = await pool.query(
    `INSERT INTO skills (user_id, category_id, title, description, type, level)
     VALUES ($1, $2, $3, $4, $5, COALESCE($6, 'beginner'))
     RETURNING id, user_id, category_id, title, description, type, level, is_active, created_at, updated_at`,
    [userId, categoryId, title, description || null, type, level || null]
  );
  return rows[0];
}

async function findSkillById(id) {
  const { rows } = await pool.query(
    `SELECT ${SKILL_COLUMNS}
     FROM skills s
     JOIN skill_categories c ON c.id = s.category_id
     JOIN users u ON u.id = s.user_id
     WHERE s.id = $1`,
    [id]
  );
  return rows[0] || null;
}

/**
 * Partial update - only fields present in `fields` are set, using
 * COALESCE against the existing row so untouched columns are preserved.
 * Ownership is enforced by the caller (controller checks skill.user_id
 * === req.user.id before calling this), NOT here, so this function stays
 * a pure data-access helper without business-rule leakage.
 */
async function updateSkill(id, fields) {
  const { title, description, categoryId, type, level, isActive } = fields;
  const { rows } = await pool.query(
    `UPDATE skills SET
       title       = COALESCE($2, title),
       description = COALESCE($3, description),
       category_id = COALESCE($4, category_id),
       type        = COALESCE($5, type),
       level       = COALESCE($6, level),
       is_active   = COALESCE($7, is_active)
     WHERE id = $1
     RETURNING id, user_id, category_id, title, description, type, level, is_active, created_at, updated_at`,
    [id, title ?? null, description ?? null, categoryId ?? null, type ?? null, level ?? null, isActive ?? null]
  );
  return rows[0] || null;
}

async function deleteSkill(id) {
  const { rowCount } = await pool.query(`DELETE FROM skills WHERE id = $1`, [id]);
  return rowCount > 0;
}

/**
 * The main marketplace browse query: filters + full-text search +
 * pagination, built dynamically but with every value parameterized.
 *
 * Search uses Postgres full-text search (to_tsvector/plainto_tsquery)
 * against the GIN index defined in schema.sql, which scales far better
 * than `ILIKE '%term%'` (a leading-wildcard ILIKE can never use a
 * standard b-tree index and forces a sequential scan on every row).
 *
 * Runs two queries: one for the page of rows, one COUNT(*) for total
 * pages. Both share the same WHERE clause/params so they always agree.
 */
async function listSkills({ type, level, categoryId, userId, search, page = 1, limit = 12 }) {
  const conditions = ['s.is_active = TRUE'];
  const params = [];

  if (type) {
    params.push(type);
    conditions.push(`s.type = $${params.length}`);
  }
  if (level) {
    params.push(level);
    conditions.push(`s.level = $${params.length}`);
  }
  if (categoryId) {
    params.push(categoryId);
    conditions.push(`s.category_id = $${params.length}`);
  }
  if (userId) {
    params.push(userId);
    conditions.push(`s.user_id = $${params.length}`);
  }
  if (search) {
    params.push(search);
    conditions.push(`to_tsvector('english', s.title || ' ' || coalesce(s.description, '')) @@ plainto_tsquery('english', $${params.length})`);
  }

  const whereClause = conditions.join(' AND ');
  const offset = (page - 1) * limit;

  params.push(limit);
  const limitParamIndex = params.length;
  params.push(offset);
  const offsetParamIndex = params.length;

  const listQuery = `
    SELECT ${SKILL_COLUMNS}
    FROM skills s
    JOIN skill_categories c ON c.id = s.category_id
    JOIN users u ON u.id = s.user_id
    WHERE ${whereClause}
    ORDER BY s.created_at DESC
    LIMIT $${limitParamIndex} OFFSET $${offsetParamIndex}
  `;

  const countQuery = `
    SELECT COUNT(*)::int AS total
    FROM skills s
    WHERE ${whereClause}
  `;

  // countQuery re-uses the same conditions but not the limit/offset params,
  // so it gets its own param slice.
  const countParams = params.slice(0, params.length - 2);

  const [listResult, countResult] = await Promise.all([
    pool.query(listQuery, params),
    pool.query(countQuery, countParams),
  ]);

  const total = countResult.rows[0].total;

  return {
    skills: listResult.rows,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(Math.ceil(total / limit), 1),
    },
  };
}

/**
 * Powers the "user profile: offered vs wanted skills" view with a
 * single round trip. We fetch all of a user's active skills once and
 * split them by type in application code - cheaper than two separate
 * queries for a per-user list that's rarely more than a few dozen rows.
 */
async function listSkillsByUser(userId) {
  const { rows } = await pool.query(
    `SELECT ${SKILL_COLUMNS}
     FROM skills s
     JOIN skill_categories c ON c.id = s.category_id
     JOIN users u ON u.id = s.user_id
     WHERE s.user_id = $1 AND s.is_active = TRUE
     ORDER BY s.created_at DESC`,
    [userId]
  );

  return {
    offered: rows.filter((r) => r.type === 'offered'),
    wanted: rows.filter((r) => r.type === 'wanted'),
  };
}

module.exports = {
  createSkill,
  findSkillById,
  updateSkill,
  deleteSkill,
  listSkills,
  listSkillsByUser,
};
