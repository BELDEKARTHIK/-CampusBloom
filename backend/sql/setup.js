/**
 * CampusBloom — one-command database setup.
 *   npm run db:setup      (from the backend folder)
 *
 * Applies every additive migration (Study Hub, Teach Me Back, Mental Wellness)
 * and then seeds the Wellness Challenges + Resource Library. Safe to re-run:
 *  - CREATE TABLE IF NOT EXISTS everywhere
 *  - "duplicate column" errors are ignored
 *  - the resources columns are added by checking information_schema, so it also
 *    works on MySQL versions older than 8.0.29 (which lack ADD COLUMN IF NOT EXISTS)
 *
 * It uses DB_NAME from your .env, so you never need to edit "USE campusbloom;".
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { pool } = require('../config/db');
const { seedWellnessChallenges, seedResources } = require('./mental_wellness_seed');

const MIGRATIONS = ['study_hub_migration.sql', 'teach_back_migration.sql', 'mental_wellness_migration.sql'];

// Columns the Resource Library needs on the existing `resources` table.
const RESOURCE_COLUMNS = [
  ['resource_type', "VARCHAR(40) DEFAULT 'article'"],
  ['difficulty_level', 'VARCHAR(20) DEFAULT NULL'],
  ['tags', 'VARCHAR(255) DEFAULT NULL'],
  ['is_wellness', 'TINYINT(1) DEFAULT 1'],
];

function splitStatements(sql) {
  const noComments = sql
    .split('\n')
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n');
  return noComments
    .split(/;\s*(?:\n|$)/)
    .map((s) => s.trim())
    .filter(Boolean);
}

async function ensureResourceColumns() {
  const [cols] = await pool.query(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'resources'`
  );
  const have = new Set(cols.map((c) => c.COLUMN_NAME));
  for (const [name, def] of RESOURCE_COLUMNS) {
    if (!have.has(name)) {
      await pool.query(`ALTER TABLE resources ADD COLUMN ${name} ${def}`);
      console.log(`   + resources.${name}`);
    }
  }
}

async function runMigration(file) {
  const sql = fs.readFileSync(path.join(__dirname, file), 'utf8');
  let ran = 0;
  for (const stmt of splitStatements(sql)) {
    if (/^USE\s/i.test(stmt)) continue; // we use DB_NAME from .env instead
    if (/^ALTER TABLE resources/i.test(stmt)) continue; // handled by ensureResourceColumns()
    try {
      await pool.query(stmt);
      ran++;
    } catch (err) {
      if (err.code === 'ER_DUP_FIELDNAME' || err.code === 'ER_DUP_KEYNAME') continue; // already applied
      throw new Error(`${file}: ${err.message}\n   Statement: ${stmt.slice(0, 120)}...`);
    }
  }
  console.log(`✅ ${file} (${ran} statements)`);
}

(async () => {
  try {
    console.log(`🌱 CampusBloom database setup → ${process.env.DB_NAME || 'campusbloom'}\n`);
    for (const file of MIGRATIONS) await runMigration(file);
    await ensureResourceColumns();
    console.log('');
    await seedWellnessChallenges();
    await seedResources();
    console.log('\n🌸 Database is ready. Restart the backend (npm run dev) and refresh the app.\n');
    process.exit(0);
  } catch (err) {
    console.error('\n❌ Setup failed:', err.message);
    process.exit(1);
  }
})();
