const { pool } = require('../config/db');
const { awardActivity, xpForLevel } = require('../utils/xp');

exports.getStats = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const [[stats]] = await pool.query(
      `SELECT *, DATEDIFF(CURDATE(), last_active_date) AS days_since_active FROM user_stats WHERE user_id = :userId`,
      { userId }
    );
    if (!stats) return res.status(404).json({ success: false, message: 'Stats not found.' });

    // The stored streak only changes when the student is active, so if they skipped a day
    // the saved number is stale. Show 0 once a full day has been missed.
    const daysSince = stats.days_since_active;
    stats.active_today = daysSince === 0;
    if (daysSince === null || daysSince > 1) stats.current_streak = 0;
    delete stats.days_since_active;

    const xpNeededForNext = xpForLevel(stats.level);
    // XP within the current level band (for a progress bar 0-100%)
    let xpFloor = 0;
    for (let lvl = 1; lvl < stats.level; lvl++) xpFloor += xpForLevel(lvl);
    const xpIntoLevel = stats.xp - xpFloor;

    const [badges] = await pool.query(
      `SELECT b.code, b.name, b.description, b.icon, ub.earned_at
       FROM user_badges ub JOIN badges b ON b.id = ub.badge_id
       WHERE ub.user_id = :userId ORDER BY ub.earned_at DESC`,
      { userId }
    );

    res.json({
      success: true,
      stats: { ...stats, xpIntoLevel, xpNeededForNext },
      badges,
    });
  } catch (err) {
    next(err);
  }
};

// One free spin per day — deterministic weighted reward table, no randomness in payout structure beyond the wheel itself.
const SPIN_REWARDS = [
  { type: 'coins', value: 10, weight: 35 },
  { type: 'coins', value: 25, weight: 20 },
  { type: 'xp', value: 15, weight: 25 },
  { type: 'coins', value: 50, weight: 10 },
  { type: 'xp', value: 40, weight: 8 },
  { type: 'coins', value: 100, weight: 2 },
];

function pickWeightedReward() {
  const totalWeight = SPIN_REWARDS.reduce((sum, r) => sum + r.weight, 0);
  let roll = Math.random() * totalWeight;
  for (const reward of SPIN_REWARDS) {
    if (roll < reward.weight) return reward;
    roll -= reward.weight;
  }
  return SPIN_REWARDS[0];
}

// GET /api/gamification/spin/status — wheel segments + whether today's spin is used.
// Uses the database's own CURDATE() so "today" matches the stored spun_at timestamps
// (the old toISOString() check used UTC and could disagree with local time).
exports.spinStatus = async (req, res, next) => {
  try {
    const [existing] = await pool.query(
      `SELECT reward_type, reward_value FROM spin_wheel_log WHERE user_id = :userId AND DATE(spun_at) = CURDATE() LIMIT 1`,
      { userId: req.user.id }
    );
    res.json({
      success: true,
      spunToday: existing.length > 0,
      lastReward: existing[0] ? { type: existing[0].reward_type, value: existing[0].reward_value } : null,
      segments: SPIN_REWARDS.map(({ type, value }) => ({ type, value })),
    });
  } catch (err) {
    next(err);
  }
};

exports.spinWheel = async (req, res, next) => {
  try {
    const userId = req.user.id;

    const [existing] = await pool.query(
      `SELECT id FROM spin_wheel_log WHERE user_id = :userId AND DATE(spun_at) = CURDATE()`,
      { userId }
    );
    if (existing.length > 0) {
      return res.status(409).json({ success: false, message: "You've already spun today! Come back tomorrow. 🎡" });
    }

    const reward = pickWeightedReward();
    await pool.query(
      `INSERT INTO spin_wheel_log (user_id, reward_type, reward_value) VALUES (:userId, :type, :value)`,
      { userId, type: reward.type, value: reward.value }
    );

    if (reward.type === 'coins') {
      await pool.query(`UPDATE user_stats SET coins = coins + :value WHERE user_id = :userId`, { value: reward.value, userId });
    } else {
      await pool.query(`UPDATE user_stats SET xp = xp + :value WHERE user_id = :userId`, { value: reward.value, userId });
    }

    res.json({ success: true, reward });
  } catch (err) {
    next(err);
  }
};

// Healthy-activity-only leaderboard: ranked by current streak, then XP. No "worst" rankings, ever.
exports.getLeaderboard = async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT u.name, u.avatar_url,
              CASE WHEN s.last_active_date >= DATE_SUB(CURDATE(), INTERVAL 1 DAY) THEN s.current_streak ELSE 0 END AS current_streak,
              s.level, s.xp
       FROM user_stats s JOIN users u ON u.id = s.user_id
       WHERE u.role = 'student' AND u.is_active = 1
       ORDER BY current_streak DESC, s.xp DESC
       LIMIT 20`
    );
    res.json({ success: true, leaderboard: rows });
  } catch (err) {
    next(err);
  }
};

exports.logFocusSession = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { sessionType, durationMinutes, subject } = req.body;

    if (!['study', 'breathing', 'meditation'].includes(sessionType)) {
      return res.status(400).json({ success: false, message: 'Invalid session type.' });
    }
    if (!durationMinutes || durationMinutes < 1) {
      return res.status(400).json({ success: false, message: 'Duration must be at least 1 minute.' });
    }

    await pool.query(
      `INSERT INTO focus_sessions (user_id, session_type, subject, duration_minutes) VALUES (:userId, :sessionType, :subject, :durationMinutes)`,
      { userId, sessionType, subject: subject || null, durationMinutes }
    );

    const reward = await awardActivity(userId, 'focus_session');
    res.status(201).json({ success: true, reward });
  } catch (err) {
    next(err);
  }
};

// "Monthly Wrapped" style reflection report
exports.getMonthlyWrapped = async (req, res, next) => {
  try {
    const userId = req.user.id;

    const [[moodStats]] = await pool.query(
      `SELECT COUNT(*) as checkins, AVG(mood_score) as avgMood
       FROM mood_entries WHERE user_id = :userId AND entry_date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)`,
      { userId }
    );
    const [[habitStats]] = await pool.query(
      `SELECT COUNT(*) as habitsCompleted
       FROM habit_logs WHERE user_id = :userId AND log_date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)`,
      { userId }
    );
    const [[journalStats]] = await pool.query(
      `SELECT COUNT(*) as entries
       FROM journal_entries WHERE user_id = :userId AND entry_date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)`,
      { userId }
    );
    const [[focusStats]] = await pool.query(
      `SELECT COALESCE(SUM(duration_minutes),0) as totalMinutes
       FROM focus_sessions WHERE user_id = :userId AND created_at >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)`,
      { userId }
    );
    const [[stats]] = await pool.query(`SELECT longest_streak, level, coins FROM user_stats WHERE user_id = :userId`, { userId });

    res.json({
      success: true,
      wrapped: {
        checkins: moodStats.checkins,
        avgMood: moodStats.avgMood ? Number(moodStats.avgMood).toFixed(1) : null,
        habitsCompleted: habitStats.habitsCompleted,
        journalEntries: journalStats.entries,
        focusMinutes: focusStats.totalMinutes,
        longestStreak: stats?.longest_streak || 0,
        level: stats?.level || 1,
        coins: stats?.coins || 0,
      },
    });
  } catch (err) {
    next(err);
  }
};
