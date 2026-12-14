const pool = require('../db/pool');
const asyncHandler = require('../utils/asyncHandler');
const v = require('../utils/validators');

const parseStoreId = (value) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

/**
 * POST /ratings: submits a rating for a store. If the user already rated the
 * store, the existing rating is replaced (one rating per user per store).
 */
const submitRating = asyncHandler(async (req, res) => {
  const storeId = parseStoreId(req.body.storeId);
  const error = v.firstError([
    storeId ? null : 'A valid store is required.',
    v.validateRating(req.body.rating),
  ]);
  if (error) return res.status(400).json({ message: error });

  const store = await pool.query('SELECT id FROM stores WHERE id = $1', [storeId]);
  if (!store.rows[0]) return res.status(404).json({ message: 'Store not found.' });

  const { rows } = await pool.query(
    `INSERT INTO ratings (user_id, store_id, rating)
     VALUES ($1, $2, $3)
     ON CONFLICT (user_id, store_id)
     DO UPDATE SET rating = EXCLUDED.rating, updated_at = NOW()
     RETURNING id, store_id, rating, updated_at`,
    [req.user.id, storeId, Number(req.body.rating)]
  );
  return res.json(rows[0]);
});

/** PUT /ratings/:storeId: modifies a rating the user has already submitted. */
const updateRating = asyncHandler(async (req, res) => {
  const storeId = parseStoreId(req.params.storeId);
  if (!storeId) return res.status(400).json({ message: 'Invalid store id.' });

  const error = v.validateRating(req.body.rating);
  if (error) return res.status(400).json({ message: error });

  const { rows } = await pool.query(
    `UPDATE ratings
     SET rating = $1, updated_at = NOW()
     WHERE user_id = $2 AND store_id = $3
     RETURNING id, store_id, rating, updated_at`,
    [Number(req.body.rating), req.user.id, storeId]
  );
  if (!rows[0]) {
    return res.status(404).json({ message: 'You have not rated this store yet.' });
  }
  return res.json(rows[0]);
});

module.exports = { submitRating, updateRating };
