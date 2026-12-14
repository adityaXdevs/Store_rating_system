const bcrypt = require('bcryptjs');
const pool = require('./pool');
const v = require('../utils/validators');

const SALT_ROUNDS = 10;

(async () => {
  const name = v.clean(process.env.ADMIN_NAME);
  const email = v.clean(process.env.ADMIN_EMAIL).toLowerCase();
  const address = v.clean(process.env.ADMIN_ADDRESS);
  const password = process.env.ADMIN_PASSWORD || '';

  const error = v.firstError([
    v.validateName(name),
    v.validateEmail(email),
    v.validateAddress(address),
    v.validatePassword(password),
  ]);
  if (error) throw new Error(`Check ADMIN_* values in .env: ${error}`);

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const result = await pool.query(
    `INSERT INTO users (name, email, address, password_hash, role)
     VALUES ($1, $2, $3, $4, 'admin')
     ON CONFLICT (email) DO NOTHING
     RETURNING id`,
    [name, email, address, passwordHash]
  );

  console.log(
    result.rowCount
      ? `Administrator created (id ${result.rows[0].id}).`
      : 'An account with that email already exists; nothing changed.'
  );
})()
  .catch((err) => {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
