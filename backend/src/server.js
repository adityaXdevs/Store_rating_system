require('dotenv').config();
const app = require('./app');
const pool = require('./db/pool');

const PORT = Number(process.env.PORT) || 5000;

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is not set. Copy .env.example to .env and fill it in.');
  process.exit(1);
}

pool
  .query('SELECT 1')
  .then(() => {
    app.listen(PORT, () => console.log(`API running at http://localhost:${PORT}/api`));
  })
  .catch((err) => {
    console.error('Could not connect to PostgreSQL:', err.message);
    process.exit(1);
  });
