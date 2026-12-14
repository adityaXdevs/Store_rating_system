const bcrypt = require('bcryptjs');
const pool = require('../db/pool');
const asyncHandler = require('../utils/asyncHandler');
const { buildFilters, buildOrderBy } = require('../utils/query');
const { getStoreRatingReport } = require('../services/ratingService');
const v = require('../utils/validators');

const SALT_ROUNDS = 10;
const ROLES = ['admin', 'user', 'owner'];

const USER_SORT = { name: 'name', email: 'email', address: 'address', role: 'role' };
const STORE_SORT = { name: 's.name', email: 's.email', address: 's.address', rating: 'rating' };

const parseId = (value) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

/** GET /admin/dashboard: totals for users, stores and ratings. */
const getDashboard = asyncHandler(async (req, res) => {
  const { rows } = await pool.query(`
    SELECT (SELECT COUNT(*) FROM users)::int   AS total_users,
           (SELECT COUNT(*) FROM stores)::int  AS total_stores,
           (SELECT COUNT(*) FROM ratings)::int AS total_ratings`);
  res.json(rows[0]);
});

/** GET /admin/users: all users with optional filters and sorting. */
const listUsers = asyncHandler(async (req, res) => {
  const role = ROLES.includes(req.query.role) ? req.query.role : undefined;
  const { where, params } = buildFilters([
    { column: 'name', value: req.query.name },
    { column: 'email', value: req.query.email },
    { column: 'address', value: req.query.address },
    { column: 'role', value: role, exact: true },
  ]);
  const orderBy = buildOrderBy(req.query.sortBy, req.query.order, USER_SORT, 'name');

  const { rows } = await pool.query(
    `SELECT id, name, email, address, role FROM users ${where} ${orderBy}`,
    params
  );
  res.json(rows);
});

/** GET /admin/users/:id: full details, including the managed store for owners. */
const getUser = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ message: 'Invalid user id.' });

  const { rows } = await pool.query(
    'SELECT id, name, email, address, role, created_at FROM users WHERE id = $1',
    [id]
  );
  if (!rows[0]) return res.status(404).json({ message: 'User not found.' });

  const user = rows[0];
  if (user.role === 'owner') {
    const store = await pool.query(
      'SELECT id, name, email, address FROM stores WHERE owner_id = $1',
      [id]
    );
    user.store = store.rows[0] || null;
  }
  return res.json(user);
});

/** POST /admin/users: creates a user, admin or store owner. */
const createUser = asyncHandler(async (req, res) => {
  const name = v.clean(req.body.name);
  const email = v.clean(req.body.email).toLowerCase();
  const address = v.clean(req.body.address);
  const { password, role } = req.body;

  const error = v.firstError([
    v.validateName(name),
    v.validateEmail(email),
    v.validateAddress(address),
    v.validatePassword(password),
    ROLES.includes(role) ? null : 'Role must be admin, user or owner.',
  ]);
  if (error) return res.status(400).json({ message: error });

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  try {
    const { rows } = await pool.query(
      `INSERT INTO users (name, email, address, password_hash, role)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, email, address, role`,
      [name, email, address, passwordHash, role]
    );
    return res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ message: 'This email is already registered.' });
    }
    throw err;
  }
});

/** GET /admin/stores: all stores with average rating, filters and sorting. */
const listStores = asyncHandler(async (req, res) => {
  const { where, params } = buildFilters([
    { column: 's.name', value: req.query.name },
    { column: 's.email', value: req.query.email },
    { column: 's.address', value: req.query.address },
  ]);
  const orderBy = buildOrderBy(req.query.sortBy, req.query.order, STORE_SORT, 'name');

  const { rows } = await pool.query(
    `SELECT s.id, s.name, s.email, s.address, s.owner_id,
            (SELECT COALESCE(ROUND(AVG(r.rating), 2), 0)::float
             FROM ratings r WHERE r.store_id = s.id) AS rating
     FROM stores s
     ${where}
     ${orderBy}`,
    params
  );
  res.json(rows);
});

/** POST /admin/stores: creates a store, optionally assigning a store owner. */
const createStore = asyncHandler(async (req, res) => {
  const name = v.clean(req.body.name);
  const email = v.clean(req.body.email).toLowerCase();
  const address = v.clean(req.body.address);
  const rawOwner = req.body.ownerId;
  const ownerId = rawOwner === undefined || rawOwner === null || rawOwner === '' ? null : parseId(rawOwner);

  const error = v.firstError([
    v.validateName(name),
    v.validateEmail(email),
    v.validateAddress(address),
    rawOwner === undefined || rawOwner === null || rawOwner === '' || ownerId
      ? null
      : 'Owner id is invalid.',
  ]);
  if (error) return res.status(400).json({ message: error });

  if (ownerId) {
    const owner = await pool.query("SELECT id FROM users WHERE id = $1 AND role = 'owner'", [ownerId]);
    if (!owner.rows[0]) {
      return res.status(400).json({ message: 'Selected owner does not exist or is not a store owner.' });
    }
  }

  try {
    const { rows } = await pool.query(
      `INSERT INTO stores (name, email, address, owner_id)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, address, owner_id`,
      [name, email, address, ownerId]
    );
    return res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({
        message: 'That store email is already in use, or this owner already manages a store.',
      });
    }
    throw err;
  }
});

/** GET /admin/stores/:id/ratings: ratings submitted for one store. */
const getStoreRatings = asyncHandler(async (req, res) => {
  const storeId = parseId(req.params.id);
  if (!storeId) return res.status(400).json({ message: 'Invalid store id.' });

  const store = await pool.query('SELECT id, name, email, address FROM stores WHERE id = $1', [storeId]);
  if (!store.rows[0]) return res.status(404).json({ message: 'Store not found.' });

  const report = await getStoreRatingReport(storeId, req.query);
  return res.json({ store: store.rows[0], ...report });
});

module.exports = {
  getDashboard,
  listUsers,
  getUser,
  createUser,
  listStores,
  createStore,
  getStoreRatings,
};
