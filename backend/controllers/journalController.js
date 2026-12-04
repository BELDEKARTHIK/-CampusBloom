const { pool } = require('../config/db');
const { encrypt, decrypt } = require('../utils/crypto');
const { awardActivity } = require('../utils/xp');

exports.createEntry = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { title, content, entryType } = req.body;

    if (!content || content.trim().length < 1) {
      return res.status(400).json({ success: false, message: 'Journal content cannot be empty.' });
    }

    const { content: encryptedContent, iv } = encrypt(content);
    const today = new Date().toISOString().slice(0, 10);
    const type = ['journal', 'gratitude', 'reflection'].includes(entryType) ? entryType : 'journal';

    const [result] = await pool.query(
      `INSERT INTO journal_entries (user_id, title, content_encrypted, iv, entry_type, entry_date)
       VALUES (:userId, :title, :encryptedContent, :iv, :type, :today)`,
      { userId, title: title || null, encryptedContent, iv, type, today }
    );

    const source = type === 'gratitude' ? 'gratitude_entry' : 'journal_entry';
    const reward = await awardActivity(userId, source);

    res.status(201).json({ success: true, entryId: result.insertId, reward });
  } catch (err) {
    next(err);
  }
};

exports.listEntries = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { type } = req.query;

    const [rows] = await pool.query(
      `SELECT id, title, content_encrypted, iv, entry_type, entry_date, created_at
       FROM journal_entries
       WHERE user_id = :userId ${type ? 'AND entry_type = :type' : ''}
       ORDER BY created_at DESC
       LIMIT 100`,
      { userId, type }
    );

    // Decrypt only when returning to the owning, authenticated user.
    const entries = rows.map((row) => ({
      id: row.id,
      title: row.title,
      content: decrypt(row.content_encrypted, row.iv),
      entryType: row.entry_type,
      entryDate: row.entry_date,
      createdAt: row.created_at,
    }));

    res.json({ success: true, entries });
  } catch (err) {
    next(err);
  }
};

exports.deleteEntry = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { entryId } = req.params;
    await pool.query(
      `DELETE FROM journal_entries WHERE id = :entryId AND user_id = :userId`,
      { entryId, userId }
    );
    res.json({ success: true, message: 'Entry deleted.' });
  } catch (err) {
    next(err);
  }
};
