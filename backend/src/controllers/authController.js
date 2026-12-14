const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db/pool');
const asyncHandler = require('../utils/asyncHandler');
const v = require('../utils/validators');

const SALT_ROUNDS = 10;
const PUBLIC_COLUMNS = 'id, name, email, address, role';

const signToken = (user) =>
  jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1d' });

const toPublicUser = (row) => ({
  id: row.id,
  name: row.name,
  email: row.email,
  address: row.address,
  role: row.role,
});

/** POST /auth/register: creates a normal user. */
const register = asyncHandler(async (req, res) => {
  const name = v.clean(req.body.name);
  const email = v.clean(req.body.email).toLowerCase();
  const address = v.clean(req.body.address);
  const { password } = req.body;

  const error = v.firstError([
    v.validateName(name),
    v.validateEmail(email),
    v.validateAddress(address),
    v.validatePassword(password),
  ]);
  if (error) return res.status(400).json({ message: error });

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  try {
    const { rows } = await pool.query(
      `INSERT INTO users (name, email, address, password_hash, role)
       VALUES ($1, $2, $3, $4, 'user')
       RETURNING ${PUBLIC_COLUMNS}`,
      [name, email, address, passwordHash]
    );
    return res.status(201).json({ user: rows[0] });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ message: 'This email is already registered.' });
    }
    throw err;
  }
});

/** POST /auth/login: returns a signed token and the user's profile. */
const login = asyncHandler(async (req, res) => {
  const email = v.clean(req.body.email).toLowerCase();
  const password = typeof req.body.password === 'string' ? req.body.password : '';

  const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
  const user = rows[0];
  const valid = user && (await bcrypt.compare(password, user.password_hash));

  if (!valid) {
    return res.status(401).json({ message: 'Invalid email or password.' });
  }
  return res.json({ token: signToken(user), user: toPublicUser(user) });
});

/** GET /auth/me: returns the logged-in user. */
const me = asyncHandler(async (req, res) => {
  const { rows } = await pool.query(`SELECT ${PUBLIC_COLUMNS} FROM users WHERE id = $1`, [
    req.user.id,
  ]);
  if (!rows[0]) return res.status(404).json({ message: 'Account not found.' });
  return res.json({ user: rows[0] });
});

/** PUT /auth/password: any logged-in role can change its own password. */
const updatePassword = asyncHandler(async (req, res) => {
  const currentPassword = typeof req.body.currentPassword === 'string' ? req.body.currentPassword : '';
  const { newPassword } = req.body;

  const error = v.validatePassword(newPassword);
  if (error) return res.status(400).json({ message: error });
  if (currentPassword === newPassword) {
    return res.status(400).json({ message: 'New password must be different from the current one.' });
  }

  const { rows } = await pool.query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
  const matches = rows[0] && (await bcrypt.compare(currentPassword, rows[0].password_hash));
  if (!matches) {
    return res.status(400).json({ message: 'Current password is incorrect.' });
  }

  const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  await pool.query('UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2', [
    passwordHash,
    req.user.id,
  ]);
  return res.json({ message: 'Password updated successfully.' });
});

module.exports = { register, login, me, updatePassword, toPublicUser };
