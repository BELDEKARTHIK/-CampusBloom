const { pool } = require('../config/db');
const { awardActivity } = require('../utils/xp');
const { analyzeExplanation } = require('../utils/aiTutor');
const { isAiAvailable, MODEL, PROVIDER } = require('../utils/anthropicClient');

const ALLOWED_MODES = ['text', 'voice', 'image'];

// mysql2 auto-parses JSON columns in most driver configurations, but guards
// defensively in case a given setup returns the raw string instead.
function safeJsonParse(value, fallback) {
  if (value == null) return fallback;
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

// POST /api/teachback/analyze
// multipart/form-data: topic, mode, explanationText (optional), image (optional file)
exports.analyze = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { topic, mode, explanationText } = req.body;

    if (!topic || topic.trim().length < 2) {
      return res.status(400).json({ success: false, message: 'Tell us which topic you\'re teaching back.' });
    }
    const inputMode = ALLOWED_MODES.includes(mode) ? mode : 'text';
    const text = (explanationText || '').trim();
    const image = req.file; // set by multer, if an image was attached

    if (!text && !image) {
      return res.status(400).json({
        success: false,
        message: 'Explain the topic by text, voice, or a photo of your notes before submitting.',
      });
    }
    if (inputMode === 'image' && !image) {
      return res.status(400).json({ success: false, message: 'Attach a photo for image mode.' });
    }

    const analysis = await analyzeExplanation({
      topic: topic.trim(),
      mode: inputMode,
      text,
      imageBuffer: image?.buffer,
      imageMimeType: image?.mimetype,
    });

    const [result] = await pool.query(
      `INSERT INTO teach_back_sessions
        (user_id, topic, input_mode, explanation_text, had_image, mastery_score, mastery_level, summary, strengths, skill_gaps, next_step)
       VALUES
        (:userId, :topic, :inputMode, :text, :hadImage, :masteryScore, :masteryLevel, :summary, :strengths, :skillGaps, :nextStep)`,
      {
        userId,
        topic: topic.trim(),
        inputMode,
        text: text || null,
        hadImage: image ? 1 : 0,
        masteryScore: analysis.masteryScore,
        masteryLevel: analysis.masteryLevel,
        summary: analysis.summary,
        strengths: JSON.stringify(analysis.strengths),
        skillGaps: JSON.stringify(analysis.skillGaps),
        nextStep: analysis.nextStep,
      }
    );

    const reward = await awardActivity(userId, 'teach_back_complete');

    // Bonus badge for a high-mastery explanation — checked here (not in the
    // generic xp.js table) since it depends on the AI's score, not a count.
    let bonusBadge = null;
    if (analysis.masteryScore >= 90) {
      const [[badge]] = await pool.query(`SELECT * FROM badges WHERE code = 'teach_back_master'`);
      if (badge) {
        const [badgeResult] = await pool.query(
          `INSERT IGNORE INTO user_badges (user_id, badge_id) VALUES (:userId, :badgeId)`,
          { userId, badgeId: badge.id }
        );
        if (badgeResult.affectedRows > 0) bonusBadge = badge;
      }
    }
    if (bonusBadge) {
      reward.newlyEarnedBadges = [...(reward.newlyEarnedBadges || []), bonusBadge];
    }

    res.status(201).json({
      success: true,
      sessionId: result.insertId,
      analysis,
      reward,
    });
  } catch (err) {
    // Never forward a 401/403 from here: those mean "your login is bad" to the
    // frontend and would sign the student out over an unrelated failure.
    if (err.status && err.status !== 401 && err.status !== 403) {
      return res.status(err.status).json({ success: false, message: err.message });
    }
    if (err.status) {
      return res.status(502).json({ success: false, message: 'The AI tutor had a problem. Please try again.' });
    }
    next(err);
  }
};

// GET /api/teachback/history
exports.history = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const [rows] = await pool.query(
      `SELECT id, topic, input_mode, mastery_score, mastery_level, summary, created_at
       FROM teach_back_sessions
       WHERE user_id = :userId
       ORDER BY created_at DESC
       LIMIT 50`,
      { userId }
    );
    res.json({ success: true, sessions: rows });
  } catch (err) {
    next(err);
  }
};

// GET /api/teachback/:id
exports.getSession = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    const [[session]] = await pool.query(
      `SELECT * FROM teach_back_sessions WHERE id = :id AND user_id = :userId`,
      { id, userId }
    );
    if (!session) return res.status(404).json({ success: false, message: 'Session not found.' });

    session.strengths = safeJsonParse(session.strengths, []);
    session.skill_gaps = safeJsonParse(session.skill_gaps, []);

    res.json({ success: true, session });
  } catch (err) {
    next(err);
  }
};

// GET /api/teachback/status — lets the UI warn early if the AI key isn't configured
exports.status = (req, res) => {
  res.json({ success: true, aiConfigured: isAiAvailable(), provider: PROVIDER, model: MODEL });
};
