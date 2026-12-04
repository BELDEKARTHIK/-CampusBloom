const { pool } = require('../config/db');
const { awardActivity } = require('../utils/xp');

const MOOD_LABELS = {
  1: 'rough',
  2: 'low',
  3: 'okay',
  4: 'good',
  5: 'great',
};

// Create today's check-in (one per day, enforced by unique key in DB)
exports.checkIn = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { moodScore, energyLevel, note } = req.body;

    if (!moodScore || moodScore < 1 || moodScore > 5) {
      return res.status(400).json({ success: false, message: 'Mood score must be between 1 and 5.' });
    }

    const today = new Date().toISOString().slice(0, 10);
    const moodLabel = MOOD_LABELS[moodScore];

    const [existing] = await pool.query(
      `SELECT id FROM mood_entries WHERE user_id = :userId AND entry_date = :today`,
      { userId, today }
    );

    if (existing.length > 0) {
      return res.status(409).json({ success: false, message: "You've already checked in today. See you tomorrow! 🌤️" });
    }

    await pool.query(
      `INSERT INTO mood_entries (user_id, mood_score, mood_label, energy_level, note, entry_date)
       VALUES (:userId, :moodScore, :moodLabel, :energyLevel, :note, :today)`,
      { userId, moodScore, moodLabel, energyLevel: energyLevel || 3, note: note || null, today }
    );

    const reward = await awardActivity(userId, 'mood_checkin');

    res.status(201).json({ success: true, message: 'Check-in recorded!', reward });
  } catch (err) {
    next(err);
  }
};

// Mood calendar / history — used for charting on frontend
exports.getHistory = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { from, to } = req.query;

    const [rows] = await pool.query(
      `SELECT entry_date, mood_score, mood_label, energy_level, note
       FROM mood_entries
       WHERE user_id = :userId
       ${from ? 'AND entry_date >= :from' : ''}
       ${to ? 'AND entry_date <= :to' : ''}
       ORDER BY entry_date DESC
       LIMIT 90`,
      { userId, from, to }
    );

    res.json({ success: true, entries: rows });
  } catch (err) {
    next(err);
  }
};

exports.getTodayStatus = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const today = new Date().toISOString().slice(0, 10);
    const [rows] = await pool.query(
      `SELECT * FROM mood_entries WHERE user_id = :userId AND entry_date = :today`,
      { userId, today }
    );
    res.json({ success: true, hasCheckedIn: rows.length > 0, entry: rows[0] || null });
  } catch (err) {
    next(err);
  }
};
