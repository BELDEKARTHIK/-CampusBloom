const { pool } = require('../config/db');
const { awardActivity } = require('../utils/xp');

// ---------- Wellness Challenges ----------
exports.listChallenges = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const [rows] = await pool.query(
      `SELECT c.*, cp.progress, cp.completed
       FROM challenges c
       LEFT JOIN challenge_participants cp ON cp.challenge_id = c.id AND cp.user_id = :userId
       WHERE c.is_active = 1 AND (c.end_date IS NULL OR c.end_date >= CURDATE())
       ORDER BY c.start_date DESC`,
      { userId }
    );
    res.json({ success: true, challenges: rows });
  } catch (err) {
    next(err);
  }
};

exports.joinChallenge = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { challengeId } = req.params;
    await pool.query(
      `INSERT IGNORE INTO challenge_participants (challenge_id, user_id) VALUES (:challengeId, :userId)`,
      { challengeId, userId }
    );
    res.json({ success: true, message: 'Challenge joined!' });
  } catch (err) {
    next(err);
  }
};

exports.updateChallengeProgress = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { challengeId } = req.params;
    const { increment } = req.body;

    const [[challenge]] = await pool.query(`SELECT * FROM challenges WHERE id = :challengeId`, { challengeId });
    if (!challenge) return res.status(404).json({ success: false, message: 'Challenge not found.' });

    const [[participant]] = await pool.query(
      `SELECT * FROM challenge_participants WHERE challenge_id = :challengeId AND user_id = :userId`,
      { challengeId, userId }
    );
    if (!participant) return res.status(400).json({ success: false, message: 'Join the challenge first.' });
    if (participant.completed) return res.json({ success: true, message: 'Already completed.' });

    const newProgress = participant.progress + (increment || 1);
    const justCompleted = newProgress >= (challenge.target || 1) || newProgress >= 100;

    await pool.query(
      `UPDATE challenge_participants SET progress = :newProgress, completed = :completed
       WHERE challenge_id = :challengeId AND user_id = :userId`,
      { newProgress, completed: justCompleted ? 1 : 0, challengeId, userId }
    );

    let reward = null;
    if (justCompleted) {
      reward = await awardActivity(userId, 'challenge_complete');
    }

    res.json({ success: true, progress: newProgress, completed: justCompleted, reward });
  } catch (err) {
    next(err);
  }
};

// ---------- Resource Library ----------
// Extended (backward compatible — every new filter is optional) to support:
// free-text search, resource type filter, and the wellness/study split,
// on top of the original category filter.
exports.listResources = async (req, res, next) => {
  try {
    const { category, search, resourceType, section } = req.query;

    const where = [];
    const params = {};

    if (category) {
      where.push('category = :category');
      params.category = category;
    }
    if (resourceType) {
      where.push('resource_type = :resourceType');
      params.resourceType = resourceType;
    }
    if (section === 'wellness') where.push('is_wellness = 1');
    if (section === 'study') where.push('is_wellness = 0');
    if (search) {
      where.push('(title LIKE :search OR description LIKE :search OR tags LIKE :search)');
      params.search = `%${search}%`;
    }

    const [rows] = await pool.query(
      `SELECT * FROM resources ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY created_at DESC`,
      params
    );
    res.json({ success: true, resources: rows });
  } catch (err) {
    next(err);
  }
};

// GET /api/resources/recommended
// Resources tied to the student's most recent (non-safety-flagged) mental
// health assessment — same deterministic selection logic used right after
// submitting a screening, so "Recommended" stays consistent across the app.
exports.recommendedResources = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const [[latest]] = await pool.query(
      `SELECT * FROM mental_health_assessments
       WHERE user_id = :userId AND safety_flag = 0
       ORDER BY created_at DESC LIMIT 1`,
      { userId }
    );

    if (!latest) {
      return res.json({ success: true, resources: [], basedOn: null });
    }

    const ids = typeof latest.recommended_resource_ids === 'string'
      ? JSON.parse(latest.recommended_resource_ids || '[]')
      : latest.recommended_resource_ids || [];

    if (!ids.length) {
      return res.json({ success: true, resources: [], basedOn: latest.assessment_type });
    }

    const placeholders = ids.map((_, i) => `:id${i}`).join(', ');
    const params = {};
    ids.forEach((id, i) => (params[`id${i}`] = id));

    const [rows] = await pool.query(`SELECT * FROM resources WHERE id IN (${placeholders})`, params);
    res.json({ success: true, resources: rows, basedOn: latest.assessment_type });
  } catch (err) {
    next(err);
  }
};

// ---------- Appointments ----------
exports.listAvailability = async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT ca.*, u.name as counselor_name
       FROM counselor_availability ca JOIN users u ON u.id = ca.counselor_id
       WHERE ca.is_booked = 0 AND ca.slot_start >= NOW()
       ORDER BY ca.slot_start ASC`
    );
    res.json({ success: true, availability: rows });
  } catch (err) {
    next(err);
  }
};

exports.bookAppointment = async (req, res, next) => {
  try {
    const studentId = req.user.id;
    const { availabilityId, note } = req.body;

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [[slot]] = await conn.query(
        `SELECT * FROM counselor_availability WHERE id = :availabilityId AND is_booked = 0 FOR UPDATE`,
        { availabilityId }
      );
      if (!slot) {
        await conn.rollback();
        return res.status(409).json({ success: false, message: 'That slot is no longer available.' });
      }

      await conn.query(`UPDATE counselor_availability SET is_booked = 1 WHERE id = :availabilityId`, { availabilityId });
      await conn.query(
        `INSERT INTO appointments (student_id, counselor_id, availability_id, student_note)
         VALUES (:studentId, :counselorId, :availabilityId, :note)`,
        { studentId, counselorId: slot.counselor_id, availabilityId, note: note || null }
      );
      await conn.commit();
      res.status(201).json({ success: true, message: 'Appointment booked!' });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  } catch (err) {
    next(err);
  }
};

exports.myAppointments = async (req, res, next) => {
  try {
    const studentId = req.user.id;
    const [rows] = await pool.query(
      `SELECT a.id, a.status, a.student_note, ca.slot_start, ca.slot_end, u.name as counselor_name
       FROM appointments a
       JOIN counselor_availability ca ON ca.id = a.availability_id
       JOIN users u ON u.id = a.counselor_id
       WHERE a.student_id = :studentId
       ORDER BY ca.slot_start DESC`,
      { studentId }
    );
    res.json({ success: true, appointments: rows });
  } catch (err) {
    next(err);
  }
};

// ---------- Notifications ----------
exports.listNotifications = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const [rows] = await pool.query(
      `SELECT * FROM notifications WHERE user_id = :userId ORDER BY created_at DESC LIMIT 30`,
      { userId }
    );
    res.json({ success: true, notifications: rows });
  } catch (err) {
    next(err);
  }
};

exports.markNotificationRead = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { notificationId } = req.params;
    await pool.query(
      `UPDATE notifications SET is_read = 1 WHERE id = :notificationId AND user_id = :userId`,
      { notificationId, userId }
    );
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
};
