const fs = require('fs');
const path = require('path');
const pool = require('./pool');

(async () => {
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(sql);
  console.log('Database schema applied.');
})()
  .catch((err) => {
    console.error('Schema setup failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
