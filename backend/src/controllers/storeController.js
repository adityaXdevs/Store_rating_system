const pool = require('../db/pool');
const asyncHandler = require('../utils/asyncHandler');
const { buildOrderBy } = require('../utils/query');

const STORE_SORT = { name: 's.name', address: 's.address', rating: 'overall_rating' };

/**
 * GET /stores: every store for a normal user. Supports `search` (matches name
 * or address), `sortBy` (name | address | rating) and `order` (asc | desc).
 * Each row includes the overall rating and the requester's own rating.
 */
const listStoresForUser = asyncHandler(async (req, res) => {
  const params = [req.user.id];
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

  let where = '';
  if (search) {
    params.push(`%${search}%`);
    where = `WHERE s.name ILIKE $${params.length} OR s.address ILIKE $${params.length}`;
  }
  const orderBy = buildOrderBy(req.query.sortBy, req.query.order, STORE_SORT, 'name');

  const { rows } = await pool.query(
    `SELECT s.id, s.name, s.address,
            (SELECT ROUND(AVG(r.rating), 2)::float FROM ratings r WHERE r.store_id = s.id) AS overall_rating,
            (SELECT r.rating FROM ratings r WHERE r.store_id = s.id AND r.user_id = $1) AS user_rating
     FROM stores s
     ${where}
     ${orderBy}`,
    params
  );
  res.json(rows);
});

module.exports = { listStoresForUser };
