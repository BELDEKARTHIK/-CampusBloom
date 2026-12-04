const { pool } = require('../config/db');
const { awardActivity } = require('../utils/xp');

// Simple rule-based content filter — blocks a denylist of harmful terms.
// No AI/ML — just a straightforward keyword screen for safety.
const BLOCKED_TERMS = ['kill', 'suicide', 'self-harm', 'hate']; // extend as needed

function containsBlockedContent(text) {
  const lower = text.toLowerCase();
  return BLOCKED_TERMS.some((term) => lower.includes(term));
}

exports.createPost = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { content, isAnonymous } = req.body;

    if (!content || content.trim().length < 1) {
      return res.status(400).json({ success: false, message: 'Post cannot be empty.' });
    }
    if (content.length > 500) {
      return res.status(400).json({ success: false, message: 'Post must be under 500 characters.' });
    }
    if (containsBlockedContent(content)) {
      return res.status(400).json({
        success: false,
        message:
          "This post can't be shared as written. If you're struggling, please reach out to a counselor through the Appointments page — support is always available.",
      });
    }

    const [result] = await pool.query(
      `INSERT INTO community_posts (user_id, content, is_anonymous, post_type)
       VALUES (:userId, :content, :isAnonymous, 'feed')`,
      { userId, content: content.trim(), isAnonymous: isAnonymous ? 1 : 0 }
    );

    res.status(201).json({ success: true, postId: result.insertId });
  } catch (err) {
    next(err);
  }
};

exports.sendCompliment = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { recipientId, content } = req.body;

    if (!recipientId || !content || content.trim().length < 1) {
      return res.status(400).json({ success: false, message: 'Recipient and message are required.' });
    }
    if (Number(recipientId) === userId) {
      return res.status(400).json({ success: false, message: "You can't send a compliment to yourself (but you're doing great)." });
    }
    if (containsBlockedContent(content)) {
      return res.status(400).json({ success: false, message: 'This message contains content that cannot be sent.' });
    }

    await pool.query(
      `INSERT INTO community_posts (user_id, content, is_anonymous, post_type, recipient_id)
       VALUES (:userId, :content, 1, 'compliment', :recipientId)`,
      { userId, content: content.trim(), recipientId }
    );

    await pool.query(
      `INSERT INTO notifications (user_id, title, message) VALUES (:recipientId, 'You received an anonymous compliment! 💌', :content)`,
      { recipientId, content: content.trim() }
    );

    const reward = await awardActivity(userId, 'community_compliment');
    res.status(201).json({ success: true, message: 'Compliment sent!', reward });
  } catch (err) {
    next(err);
  }
};

exports.getFeed = async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT cp.id, cp.content, cp.is_anonymous, cp.reactions_count, cp.created_at,
              CASE WHEN cp.is_anonymous = 1 THEN 'A Fellow Student' ELSE u.name END as author_name
       FROM community_posts cp
       JOIN users u ON u.id = cp.user_id
       WHERE cp.post_type = 'feed'
       ORDER BY cp.created_at DESC
       LIMIT 50`
    );
    res.json({ success: true, posts: rows });
  } catch (err) {
    next(err);
  }
};

exports.getMyCompliments = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const [rows] = await pool.query(
      `SELECT id, content, created_at FROM community_posts
       WHERE recipient_id = :userId AND post_type = 'compliment'
       ORDER BY created_at DESC`,
      { userId }
    );
    res.json({ success: true, compliments: rows });
  } catch (err) {
    next(err);
  }
};

exports.reactToPost = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { postId } = req.params;

    const [existing] = await pool.query(
      `SELECT * FROM post_reactions WHERE post_id = :postId AND user_id = :userId`,
      { postId, userId }
    );
    if (existing.length > 0) {
      await pool.query(`DELETE FROM post_reactions WHERE post_id = :postId AND user_id = :userId`, { postId, userId });
      await pool.query(`UPDATE community_posts SET reactions_count = GREATEST(reactions_count - 1, 0) WHERE id = :postId`, { postId });
      return res.json({ success: true, reacted: false });
    }

    await pool.query(`INSERT INTO post_reactions (post_id, user_id) VALUES (:postId, :userId)`, { postId, userId });
    await pool.query(`UPDATE community_posts SET reactions_count = reactions_count + 1 WHERE id = :postId`, { postId });
    res.json({ success: true, reacted: true });
  } catch (err) {
    next(err);
  }
};
