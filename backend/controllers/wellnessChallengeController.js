const { pool } = require('../config/db');
const { awardActivity } = require('../utils/xp');

function parseActivities(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch {
      return [];
    }
  }
  return [];
}

// GET /api/wellness/challenges
// Lists all active challenges with this user's participation status, if any.
exports.listChallenges = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const [rows] = await pool.query(
      `SELECT wc.id, wc.slug, wc.title, wc.description, wc.category, wc.icon, wc.duration_days,
              wc.xp_reward, wc.coin_reward,
              wcp.id as participant_id, wcp.current_day, wcp.progress_percent, wcp.completed, wcp.started_at
       FROM wellness_challenges wc
       LEFT JOIN wellness_challenge_participants wcp
         ON wcp.challenge_id = wc.id AND wcp.user_id = :userId
       WHERE wc.is_active = 1
       ORDER BY wc.sort_order ASC, wc.id ASC`,
      { userId }
    );
    res.json({ success: true, challenges: rows });
  } catch (err) {
    next(err);
  }
};

// GET /api/wellness/challenges/:slug
// Full detail: every day + activities, plus this user's per-activity progress.
exports.getChallenge = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { slug } = req.params;

    const [[challenge]] = await pool.query(`SELECT * FROM wellness_challenges WHERE slug = :slug AND is_active = 1`, { slug });
    if (!challenge) return res.status(404).json({ success: false, message: 'Challenge not found.' });

    const [days] = await pool.query(
      `SELECT day_number, title, activities FROM wellness_challenge_days WHERE challenge_id = :id ORDER BY day_number ASC`,
      { id: challenge.id }
    );

    const [[participant]] = await pool.query(
      `SELECT * FROM wellness_challenge_participants WHERE challenge_id = :id AND user_id = :userId`,
      { id: challenge.id, userId }
    );

    let completedKeys = new Set();
    if (participant) {
      const [progressRows] = await pool.query(
        `SELECT day_number, activity_key FROM wellness_challenge_progress WHERE participant_id = :pid`,
        { pid: participant.id }
      );
      completedKeys = new Set(progressRows.map((p) => `${p.day_number}:${p.activity_key}`));
    }

    const daysOut = days.map((d) => ({
      dayNumber: d.day_number,
      title: d.title,
      activities: parseActivities(d.activities).map((a) => ({
        ...a,
        completed: completedKeys.has(`${d.day_number}:${a.key}`),
      })),
    }));

    res.json({
      success: true,
      challenge: {
        id: challenge.id,
        slug: challenge.slug,
        title: challenge.title,
        description: challenge.description,
        category: challenge.category,
        icon: challenge.icon,
        durationDays: challenge.duration_days,
        xpReward: challenge.xp_reward,
        coinReward: challenge.coin_reward,
      },
      participant: participant
        ? {
            id: participant.id,
            currentDay: participant.current_day,
            progressPercent: participant.progress_percent,
            completed: !!participant.completed,
            startedAt: participant.started_at,
            completedAt: participant.completed_at,
          }
        : null,
      days: daysOut,
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/wellness/challenges/:slug/start
exports.startChallenge = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { slug } = req.params;
    const [[challenge]] = await pool.query(`SELECT * FROM wellness_challenges WHERE slug = :slug AND is_active = 1`, { slug });
    if (!challenge) return res.status(404).json({ success: false, message: 'Challenge not found.' });

    await pool.query(
      `INSERT IGNORE INTO wellness_challenge_participants (challenge_id, user_id) VALUES (:challengeId, :userId)`,
      { challengeId: challenge.id, userId }
    );

    res.status(201).json({ success: true, message: 'Challenge started!' });
  } catch (err) {
    next(err);
  }
};

// POST /api/wellness/challenges/:slug/days/:dayNumber/activities/:activityKey/complete
exports.completeActivity = async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const userId = req.user.id;
    const { slug, dayNumber, activityKey } = req.params;

    const [[challenge]] = await conn.query(`SELECT * FROM wellness_challenges WHERE slug = :slug AND is_active = 1`, { slug });
    if (!challenge) {
      conn.release();
      return res.status(404).json({ success: false, message: 'Challenge not found.' });
    }

    const [[participant]] = await conn.query(
      `SELECT * FROM wellness_challenge_participants WHERE challenge_id = :id AND user_id = :userId`,
      { id: challenge.id, userId }
    );
    if (!participant) {
      conn.release();
      return res.status(400).json({ success: false, message: 'Start the challenge first.' });
    }
    if (participant.completed) {
      conn.release();
      return res.json({ success: true, message: 'Challenge already completed.', alreadyCompleted: true });
    }

    const [[dayRow]] = await conn.query(
      `SELECT * FROM wellness_challenge_days WHERE challenge_id = :id AND day_number = :dayNumber`,
      { id: challenge.id, dayNumber }
    );
    if (!dayRow) {
      conn.release();
      return res.status(404).json({ success: false, message: 'Day not found for this challenge.' });
    }
    const activities = parseActivities(dayRow.activities);
    const validActivity = activities.find((a) => a.key === activityKey);
    if (!validActivity) {
      conn.release();
      return res.status(400).json({ success: false, message: 'Unknown activity for this day.' });
    }

    await conn.beginTransaction();

    const [insertResult] = await conn.query(
      `INSERT IGNORE INTO wellness_challenge_progress (participant_id, user_id, challenge_id, day_number, activity_key)
       VALUES (:participantId, :userId, :challengeId, :dayNumber, :activityKey)`,
      { participantId: participant.id, userId, challengeId: challenge.id, dayNumber, activityKey }
    );

    let reward = null;
    let justFinishedChallenge = false;

    if (insertResult.affectedRows > 0) {
      // Recompute overall progress across every activity in every day of this
      // challenge. JSON array lengths aren't portable to compute purely in
      // SQL across MySQL versions, so total activity count is summed in JS.
      const [allDays] = await conn.query(`SELECT activities FROM wellness_challenge_days WHERE challenge_id = :id`, { id: challenge.id });
      const totalActivityCount = allDays.reduce((sum, d) => sum + parseActivities(d.activities).length, 0);

      const [[{ doneCount }]] = await conn.query(
        `SELECT COUNT(*) as doneCount FROM wellness_challenge_progress WHERE participant_id = :pid`,
        { pid: participant.id }
      );

      const progressPercent = totalActivityCount > 0 ? Math.min(100, Math.round((doneCount / totalActivityCount) * 100)) : 0;
      const newCurrentDay = Math.min(challenge.duration_days, Math.max(participant.current_day, Number(dayNumber)));
      const justFinished = progressPercent >= 100;

      await conn.query(
        `UPDATE wellness_challenge_participants
         SET progress_percent = :progressPercent, current_day = :newCurrentDay,
             completed = :completed, completed_at = :completedAt
         WHERE id = :id`,
        {
          progressPercent,
          newCurrentDay,
          completed: justFinished ? 1 : 0,
          completedAt: justFinished ? new Date() : null,
          id: participant.id,
        }
      );

      await conn.commit();
      conn.release();

      // Award small XP for the activity itself, then a bigger bonus on full completion.
      reward = await awardActivity(userId, 'wellness_challenge_activity');
      if (justFinished) {
        justFinishedChallenge = true;
        const completionReward = await awardActivity(userId, 'wellness_challenge_complete');
        reward = {
          ...completionReward,
          xpGained: reward.xpGained + completionReward.xpGained,
          coinsGained: reward.coinsGained + completionReward.coinsGained,
        };
      }

      return res.json({
        success: true,
        progressPercent,
        completed: justFinished,
        justFinishedChallenge,
        reward,
      });
    }

    await conn.commit();
    conn.release();
    res.json({ success: true, message: 'Already logged for today.', alreadyLogged: true });
  } catch (err) {
    try {
      await conn.rollback();
    } catch {}
    conn.release();
    next(err);
  }
};

// GET /api/wellness/my-progress
exports.myProgress = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const [rows] = await pool.query(
      `SELECT wc.slug, wc.title, wc.icon, wc.category, wc.duration_days,
              wcp.progress_percent, wcp.completed, wcp.started_at, wcp.completed_at, wcp.current_day
       FROM wellness_challenge_participants wcp
       JOIN wellness_challenges wc ON wc.id = wcp.challenge_id
       WHERE wcp.user_id = :userId
       ORDER BY wcp.started_at DESC`,
      { userId }
    );
    const summary = {
      totalStarted: rows.length,
      totalCompleted: rows.filter((r) => r.completed).length,
    };
    res.json({ success: true, progress: rows, summary });
  } catch (err) {
    next(err);
  }
};
