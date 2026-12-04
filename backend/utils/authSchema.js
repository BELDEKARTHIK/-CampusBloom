const { pool } = require('../config/db');

/**
 * Adds the columns Google sign-in needs to the existing `users` table.
 * Runs automatically when the server starts, only adds what is missing, and never touches
 * existing data — so nobody has to run a manual migration.
 */
const COLUMNS = [
  ['google_id', 'VARCHAR(64) DEFAULT NULL'],
  ['email_verified', 'TINYINT(1) NOT NULL DEFAULT 0'],
  ['auth_provider', "VARCHAR(20) NOT NULL DEFAULT 'local'"],
];

async function ensureAuthSchema() {
  try {
    const [cols] = await pool.query(
      `SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users'`
    );
    const have = new Set(cols.map((c) => c.COLUMN_NAME));
    for (const [name, def] of COLUMNS) {
      if (!have.has(name)) {
        await pool.query(`ALTER TABLE users ADD COLUMN ${name} ${def}`);
        console.log(`   + users.${name}`);
      }
    }
    const [idx] = await pool.query(
      `SELECT 1 FROM information_schema.STATISTICS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND INDEX_NAME = 'uq_users_google_id'`
    );
    if (idx.length === 0) {
      await pool.query(`ALTER TABLE users ADD UNIQUE INDEX uq_users_google_id (google_id)`);
    }
  } catch (err) {
    console.error('⚠️  Could not prepare Google sign-in columns:', err.message);
  }
}

module.exports = { ensureAuthSchema };
