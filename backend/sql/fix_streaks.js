/**
 * One-time streak repair:   npm run fix:streaks   (from the backend folder)
 *
 * Older versions of CampusBloom compared UTC dates with local-time dates, which could inflate
 * a student's streak (it went up on every activity instead of once per day). This script rebuilds
 * every student's current/longest streak and last-active date from their real activity history
 * (the xp_transactions table). Safe to re-run; it never touches XP, coins, badges or levels.
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { pool } = require('../config/db');

const DAY = 86400000;
const asUtc = (d) => Date.parse(`${d}T00:00:00Z`);

async function main() {
  const [[{ today }]] = await pool.query(`SELECT DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS today`);
  const [users] = await pool.query(`SELECT user_id FROM user_stats`);
  let changed = 0;

  for (const { user_id: userId } of users) {
    const [rows] = await pool.query(
      `SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS d FROM xp_transactions
       WHERE user_id = :userId GROUP BY d ORDER BY d`,
      { userId }
    );
    const days = rows.map((r) => r.d);

    let longest = 0;
    let run = 0;
    let prev = null;
    for (const d of days) {
      run = prev !== null && asUtc(d) - prev === DAY ? run + 1 : 1;
      longest = Math.max(longest, run);
      prev = asUtc(d);
    }
    const last = days.length ? days[days.length - 1] : null;
    // The streak is "alive" only if the last active day is today or yesterday.
    const alive = last !== null && (asUtc(today) - asUtc(last)) / DAY <= 1;
    const current = alive ? run : 0;

    const [res] = await pool.query(
      `UPDATE user_stats SET current_streak = :current, longest_streak = :longest, last_active_date = :last
       WHERE user_id = :userId AND (current_streak <> :current OR longest_streak <> :longest OR NOT (last_active_date <=> :last))`,
      { current, longest, last, userId }
    );
    if (res.affectedRows) changed += 1;
  }
  console.log(`✅ Streaks rebuilt from activity history. Updated ${changed} of ${users.length} student(s).`);
  await pool.end();
}

main().catch((e) => {
  console.error('❌ Streak repair failed:', e.message);
  process.exit(1);
});
