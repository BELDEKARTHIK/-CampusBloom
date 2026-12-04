const { pool } = require('../config/db');
const { awardActivity } = require('../utils/xp');

exports.createHabit = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { title, icon, frequency, targetPerPeriod } = req.body;

    if (!title || title.trim().length < 2) {
      return res.status(400).json({ success: false, message: 'Habit title is required.' });
    }

    const [result] = await pool.query(
      `INSERT INTO habits (user_id, title, icon, frequency, target_per_period)
       VALUES (:userId, :title, :icon, :frequency, :targetPerPeriod)`,
      {
        userId,
        title: title.trim(),
        icon: icon || '🌱',
        frequency: frequency === 'weekly' ? 'weekly' : 'daily',
        targetPerPeriod: targetPerPeriod || 1,
      }
    );

    res.status(201).json({ success: true, habitId: result.insertId });
  } catch (err) {
    next(err);
  }
};

exports.listHabits = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const today = new Date().toISOString().slice(0, 10);

    const [habits] = await pool.query(
      `SELECT h.*,
        EXISTS(SELECT 1 FROM habit_logs hl WHERE hl.habit_id = h.id AND hl.log_date = :today) AS completed_today
       FROM habits h
       WHERE h.user_id = :userId AND h.is_active = 1
       ORDER BY h.created_at DESC`,
      { userId, today }
    );

    res.json({ success: true, habits });
  } catch (err) {
    next(err);
  }
};

exports.completeHabit = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { habitId } = req.params;
    const today = new Date().toISOString().slice(0, 10);

    const [habitRows] = await pool.query(
      `SELECT * FROM habits WHERE id = :habitId AND user_id = :userId`,
      { habitId, userId }
    );
    if (habitRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Habit not found.' });
    }

    const [existingLog] = await pool.query(
      `SELECT id FROM habit_logs WHERE habit_id = :habitId AND log_date = :today`,
      { habitId, today }
    );
    if (existingLog.length > 0) {
      return res.status(409).json({ success: false, message: 'Already marked complete for today.' });
    }

    await pool.query(
      `INSERT INTO habit_logs (habit_id, user_id, log_date, completed) VALUES (:habitId, :userId, :today, 1)`,
      { habitId, userId, today }
    );

    const reward = await awardActivity(userId, 'habit_complete');

    res.json({ success: true, message: 'Habit completed! 🎉', reward });
  } catch (err) {
    next(err);
  }
};

exports.deleteHabit = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { habitId } = req.params;
    await pool.query(
      `UPDATE habits SET is_active = 0 WHERE id = :habitId AND user_id = :userId`,
      { habitId, userId }
    );
    res.json({ success: true, message: 'Habit removed.' });
  } catch (err) {
    next(err);
  }
};
