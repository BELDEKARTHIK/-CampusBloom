const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const caPath = path.join(__dirname, '..', 'ca.pem');

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 4000),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'campusbloom',

  ssl: {
    ca: fs.readFileSync(caPath),
    rejectUnauthorized: true
  },

  waitForConnections: true,
  connectionLimit: 5,
  queueLimit: 0,
  namedPlaceholders: true
});

async function verifyConnection() {
  try {
    const connection = await pool.getConnection();
    console.log('✅ TiDB Cloud connected successfully');
    connection.release();
  } catch (err) {
    console.error('❌ TiDB connection failed:', err.message);
    throw err;
  }
}

module.exports = { pool, verifyConnection };