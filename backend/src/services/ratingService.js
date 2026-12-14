const pool = require('../db/pool');
const { buildOrderBy } = require('../utils/query');

const RATING_SORT = {
  name: 'u.name',
  email: 'u.email',
  address: 'u.address',
  rating: 'r.rating',
  date: 'r.updated_at',
};

/**
 * Returns the average rating, the rating count and the list of ratings
 * (with rater details) for one store. Used by both the admin and owner views.
 */
async function getStoreRatingReport(storeId, { sortBy, order } = {}) {
  const orderBy = buildOrderBy(sortBy, order, RATING_SORT, 'date');

  const [summary, list] = await Promise.all([
    pool.query(
      `SELECT COALESCE(ROUND(AVG(rating), 2), 0)::float AS average_rating,
              COUNT(*)::int AS total_ratings
       FROM ratings
       WHERE store_id = $1`,
      [storeId]
    ),
    pool.query(
      `SELECT r.id, r.rating, r.updated_at, u.id AS user_id, u.name, u.email, u.address
       FROM ratings r
       JOIN users u ON u.id = r.user_id
       WHERE r.store_id = $1
       ${orderBy}`,
      [storeId]
    ),
  ]);

  return {
    averageRating: summary.rows[0].average_rating,
    totalRatings: summary.rows[0].total_ratings,
    ratings: list.rows,
  };
}

module.exports = { getStoreRatingReport };
