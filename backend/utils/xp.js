const { pool } = require('../config/db');

/**
 * CampusBloom Gamification Engine
 * Pure rule-based logic — no AI/ML. Deterministic reward tables + thresholds.
 */

// XP required to reach each level uses a simple curve: level*150
function xpForLevel(level) {
  return level * 150;
}

function levelFromXp(totalXp) {
  let level = 1;
  let remaining = totalXp;
  while (remaining >= xpForLevel(level)) {
    remaining -= xpForLevel(level);
    level += 1;
  }
  return level;
}

// Reward table per activity source — tune freely, this is the whole "engine".
const REWARD_TABLE = {
  mood_checkin: { xp: 10, coins: 5 },
  habit_complete: { xp: 8, coins: 3 },
  journal_entry: { xp: 15, coins: 5 },
  gratitude_entry: { xp: 12, coins: 4 },
  focus_session: { xp: 20, coins: 8 },
  challenge_complete: { xp: 30, coins: 15 },
  community_compliment: { xp: 6, coins: 2 },
  study_task_complete: { xp: 12, coins: 4 },
  study_goal_complete: { xp: 40, coins: 20 },
  teach_back_complete: { xp: 25, coins: 10 },
  mental_health_checkin: { xp: 15, coins: 6 },
  wellness_challenge_activity: { xp: 10, coins: 4 },
  wellness_challenge_complete: { xp: 60, coins: 30 },
};

/**
 * Awards XP/coins for a given activity, updates streak, and checks badge unlocks.
 * Returns a summary the frontend can animate (level-up, badges earned, etc).
 */
async function awardActivity(userId, source) {
  const reward = REWARD_TABLE[source];
  if (!reward) throw new Error(`Unknown reward source: ${source}`);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Ensure stats row exists
    await conn.query(
      `INSERT IGNORE INTO user_stats (user_id) VALUES (:userId)`,
      { userId }
    );

    const [[stats]] = await conn.query(
      `SELECT * FROM user_stats WHERE user_id = :userId FOR UPDATE`,
      { userId }
    );

    // ---- Streak logic ----
    // All "day" maths is done by MySQL itself (CURDATE / DATE_FORMAT) so today, yesterday and
    // last_active_date are always in the same clock and timezone. The old JS version compared
    // UTC dates against local-time DATE values, which made the streak jump on every activity
    // for anyone east of UTC (e.g. India) and break around midnight.
    const [[dayInfo]] = await conn.query(
      `SELECT DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS today,
              DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 DAY), '%Y-%m-%d') AS yesterday,
              DATE_FORMAT(last_active_date, '%Y-%m-%d') AS lastActive
       FROM user_stats WHERE user_id = :userId`,
      { userId }
    );
    const { today, yesterday } = dayInfo;
    const lastActiveStr = dayInfo.lastActive;
    let { current_streak: currentStreak, longest_streak: longestStreak } = stats;

    if (lastActiveStr === today) {
      // already counted today, streak unchanged (but never show 0 on a day with activity)
      currentStreak = Math.max(currentStreak, 1);
    } else if (lastActiveStr === yesterday) {
      currentStreak += 1;
    } else {
      currentStreak = 1; // streak broken or first activity
    }
    longestStreak = Math.max(longestStreak, currentStreak);

    // ---- XP / Level / Coins ----
    const newTotalXp = stats.xp + reward.xp;
    const oldLevel = stats.level;
    const newLevel = levelFromXp(newTotalXp);
    const newCoins = stats.coins + reward.coins;

    await conn.query(
      `UPDATE user_stats
       SET xp = :xp, level = :level, coins = :coins,
           current_streak = :currentStreak, longest_streak = :longestStreak,
           last_active_date = :today
       WHERE user_id = :userId`,
      { xp: newTotalXp, level: newLevel, coins: newCoins, currentStreak, longestStreak, today, userId }
    );

    await conn.query(
      `INSERT INTO xp_transactions (user_id, source, xp_amount, coin_amount)
       VALUES (:userId, :source, :xp, :coins)`,
      { userId, source, xp: reward.xp, coins: reward.coins }
    );

    // ---- Badge checks (rule-based thresholds) ----
    const newlyEarnedBadges = await checkAndAwardBadges(conn, userId, {
      currentStreak,
      source,
    });

    await conn.commit();

    return {
      xpGained: reward.xp,
      coinsGained: reward.coins,
      totalXp: newTotalXp,
      level: newLevel,
      leveledUp: newLevel > oldLevel,
      coins: newCoins,
      currentStreak,
      longestStreak,
      newlyEarnedBadges,
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function checkAndAwardBadges(conn, userId, { currentStreak, source }) {
  const earned = [];
  const candidates = [];

  if (source === 'mood_checkin') candidates.push('first_checkin');
  if (currentStreak === 7) candidates.push('streak_7');
  if (currentStreak === 30) candidates.push('streak_30');

  if (source === 'journal_entry' || source === 'gratitude_entry') {
    const [[{ count }]] = await conn.query(
      `SELECT COUNT(*) as count FROM journal_entries WHERE user_id = :userId`,
      { userId }
    );
    if (count === 10) candidates.push('journal_10');
  }

  if (source === 'habit_complete') {
    const [[{ count }]] = await conn.query(
      `SELECT COUNT(*) as count FROM habit_logs WHERE user_id = :userId AND completed = 1`,
      { userId }
    );
    if (count === 30) candidates.push('habit_master');
  }

  if (source === 'community_compliment') {
    const [[{ count }]] = await conn.query(
      `SELECT COUNT(*) as count FROM community_posts WHERE user_id = :userId AND post_type = 'compliment'`,
      { userId }
    );
    if (count === 5) candidates.push('kindness');
  }

  if (source === 'study_task_complete') {
    const [[{ count }]] = await conn.query(
      `SELECT COUNT(*) as count FROM study_tasks WHERE user_id = :userId AND status = 'completed'`,
      { userId }
    );
    if (count === 20) candidates.push('task_master');
  }

  if (source === 'study_goal_complete') {
    candidates.push('goal_getter');
  }

  if (source === 'wellness_challenge_complete') {
    candidates.push('wellness_challenge_complete');
    const [[{ count }]] = await conn.query(
      `SELECT COUNT(*) as count FROM wellness_challenge_participants WHERE user_id = :userId AND completed = 1`,
      { userId }
    );
    if (count === 3) candidates.push('wellness_streaker');
  }

  if (source === 'teach_back_complete') {
    const [[{ count }]] = await conn.query(
      `SELECT COUNT(*) as count FROM teach_back_sessions WHERE user_id = :userId`,
      { userId }
    );
    if (count === 5) candidates.push('teach_back_5');
  }

  for (const code of candidates) {
    const [[badge]] = await conn.query(`SELECT * FROM badges WHERE code = :code`, { code });
    if (!badge) continue;
    const [result] = await conn.query(
      `INSERT IGNORE INTO user_badges (user_id, badge_id) VALUES (:userId, :badgeId)`,
      { userId, badgeId: badge.id }
    );
    if (result.affectedRows > 0) earned.push(badge);
  }

  return earned;
}

module.exports = { awardActivity, xpForLevel, levelFromXp, REWARD_TABLE };
