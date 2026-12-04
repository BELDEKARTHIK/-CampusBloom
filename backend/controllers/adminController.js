const { pool } = require('../config/db');

// ---------- Admin ----------
exports.getPlatformStats = async (req, res, next) => {
  try {
    const [[{ totalStudents }]] = await pool.query(
      `SELECT COUNT(*) as totalStudents FROM users WHERE role = 'student'`
    );
    const [[{ activeToday }]] = await pool.query(
      `SELECT COUNT(*) as activeToday FROM user_stats WHERE last_active_date = CURDATE()`
    );
    const [[{ totalCheckins }]] = await pool.query(`SELECT COUNT(*) as totalCheckins FROM mood_entries`);
    const [[{ totalJournalEntries }]] = await pool.query(`SELECT COUNT(*) as totalJournalEntries FROM journal_entries`);
    const [[{ avgMood }]] = await pool.query(
      `SELECT AVG(mood_score) as avgMood FROM mood_entries WHERE entry_date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)`
    );
    const [moodTrend] = await pool.query(
      `SELECT entry_date, AVG(mood_score) as avgMood, COUNT(*) as checkins
       FROM mood_entries
       WHERE entry_date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
       GROUP BY entry_date ORDER BY entry_date ASC`
    );

    res.json({
      success: true,
      overview: {
        totalStudents,
        activeToday,
        totalCheckins,
        totalJournalEntries,
        avgMood: avgMood ? Number(avgMood).toFixed(2) : null,
      },
      moodTrend,
    });
  } catch (err) {
    next(err);
  }
};

exports.listUsers = async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, name, email, role, university, is_active, created_at FROM users ORDER BY created_at DESC LIMIT 200`
    );
    res.json({ success: true, users: rows });
  } catch (err) {
    next(err);
  }
};

exports.setUserActive = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const { isActive } = req.body;
    await pool.query(`UPDATE users SET is_active = :isActive WHERE id = :userId`, { isActive: isActive ? 1 : 0, userId });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
};

exports.getAuditLogs = async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT al.*, u.name as user_name FROM audit_logs al
       LEFT JOIN users u ON u.id = al.user_id
       ORDER BY al.created_at DESC LIMIT 200`
    );
    res.json({ success: true, logs: rows });
  } catch (err) {
    next(err);
  }
};

exports.createCampusEvent = async (req, res, next) => {
  try {
    const { title, description, location, eventDate } = req.body;
    if (!title || !eventDate) {
      return res.status(400).json({ success: false, message: 'Title and date are required.' });
    }
    await pool.query(
      `INSERT INTO campus_events (title, description, location, event_date, created_by)
       VALUES (:title, :description, :location, :eventDate, :createdBy)`,
      { title, description: description || null, location: location || null, eventDate, createdBy: req.user.id }
    );
    res.status(201).json({ success: true, message: 'Event created.' });
  } catch (err) {
    next(err);
  }
};

exports.createResource = async (req, res, next) => {
  try {
    const { title, description, category, resourceUrl, thumbnailUrl } = req.body;
    if (!title) return res.status(400).json({ success: false, message: 'Title is required.' });
    await pool.query(
      `INSERT INTO resources (title, description, category, resource_url, thumbnail_url)
       VALUES (:title, :description, :category, :resourceUrl, :thumbnailUrl)`,
      { title, description: description || null, category: category || null, resourceUrl: resourceUrl || null, thumbnailUrl: thumbnailUrl || null }
    );
    res.status(201).json({ success: true, message: 'Resource added.' });
  } catch (err) {
    next(err);
  }
};

// ---------- Counselor ----------
exports.addAvailability = async (req, res, next) => {
  try {
    const counselorId = req.user.id;
    const { slotStart, slotEnd } = req.body;
    if (!slotStart || !slotEnd) {
      return res.status(400).json({ success: false, message: 'Start and end time required.' });
    }
    await pool.query(
      `INSERT INTO counselor_availability (counselor_id, slot_start, slot_end) VALUES (:counselorId, :slotStart, :slotEnd)`,
      { counselorId, slotStart, slotEnd }
    );
    res.status(201).json({ success: true, message: 'Availability added.' });
  } catch (err) {
    next(err);
  }
};

exports.myAppointmentsAsCounselor = async (req, res, next) => {
  try {
    const counselorId = req.user.id;
    const [rows] = await pool.query(
      `SELECT a.id, a.status, a.student_note, ca.slot_start, ca.slot_end, u.name as student_name
       FROM appointments a
       JOIN counselor_availability ca ON ca.id = a.availability_id
       JOIN users u ON u.id = a.student_id
       WHERE a.counselor_id = :counselorId
       ORDER BY ca.slot_start DESC`,
      { counselorId }
    );
    res.json({ success: true, appointments: rows });
  } catch (err) {
    next(err);
  }
};

// Aggregate, anonymized wellness trend — a counselor never sees a single
// student's private journal/mood entries here, only cohort-level averages,
// to protect student privacy while still surfacing early warning trends.
exports.getCohortWellnessTrend = async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT entry_date, AVG(mood_score) as avgMood, COUNT(DISTINCT user_id) as studentsCheckedIn
       FROM mood_entries
       WHERE entry_date >= DATE_SUB(CURDATE(), INTERVAL 14 DAY)
       GROUP BY entry_date ORDER BY entry_date ASC`
    );
    res.json({ success: true, trend: rows });
  } catch (err) {
    next(err);
  }
};
