const pool = require('../db/pool');
const asyncHandler = require('../utils/asyncHandler');
const { getStoreRatingReport } = require('../services/ratingService');

/**
 * GET /owner/dashboard: the owner's store, its average rating, and the users
 * who rated it. Accepts `sortBy` (name | email | address | rating | date) and `order`.
 */
const getDashboard = asyncHandler(async (req, res) => {
  const { rows } = await pool.query(
    'SELECT id, name, email, address FROM stores WHERE owner_id = $1',
    [req.user.id]
  );
  if (!rows[0]) {
    return res.status(404).json({ message: 'No store is assigned to this owner account.' });
  }

  const report = await getStoreRatingReport(rows[0].id, req.query);
  return res.json({ store: rows[0], ...report });
});

module.exports = { getDashboard };
