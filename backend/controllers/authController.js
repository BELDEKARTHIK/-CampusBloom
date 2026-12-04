const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const validator = require('validator');
const { pool } = require('../config/db');
const { verifyGoogleCredential, isGoogleEnabled, getClientId } = require('../utils/googleAuth');

const SALT_ROUNDS = 12;

function signToken(user) {
  return jwt.sign(
    { id: user.id, role: user.role, email: user.email, name: user.name },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

async function logAudit(userId, action, details, ip) {
  try {
    await pool.query(
      `INSERT INTO audit_logs (user_id, action, details, ip_address) VALUES (:userId, :action, :details, :ip)`,
      { userId, action, details, ip }
    );
  } catch (e) {
    console.error('Audit log failed:', e.message);
  }
}

exports.register = async (req, res, next) => {
  try {
    const { name, email, password, university } = req.body;

    if (process.env.REQUIRE_GOOGLE_SIGNUP === 'true') {
      return res.status(403).json({
        success: false,
        message: 'New accounts must be created with "Continue with Google" so your email is verified.',
      });
    }

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email and password are required.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters.' });
    }

    const [existing] = await pool.query(`SELECT id FROM users WHERE email = :email`, { email });
    if (existing.length > 0) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    const [result] = await pool.query(
      `INSERT INTO users (name, email, password_hash, university, role) VALUES (:name, :email, :passwordHash, :university, 'student')`,
      { name, email, passwordHash, university: university || null }
    );

    const userId = result.insertId;
    await pool.query(`INSERT INTO user_stats (user_id) VALUES (:userId)`, { userId });
    await logAudit(userId, 'REGISTER', `New student registered: ${email}`, req.ip);

    const user = { id: userId, name, email, role: 'student' };
    const token = signToken(user);

    res.status(201).json({ success: true, token, user });
  } catch (err) {
    next(err);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    const [rows] = await pool.query(`SELECT * FROM users WHERE email = :email`, { email });
    const user = rows[0];

    // Generic message on purpose — don't reveal whether the email exists.
    if (!user || !user.is_active) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      await logAudit(user.id, 'LOGIN_FAILED', `Failed login attempt for ${email}`, req.ip);
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    await logAudit(user.id, 'LOGIN_SUCCESS', `Login for ${email}`, req.ip);

    const token = signToken(user);
    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatarUrl: user.avatar_url,
        themePreference: user.theme_preference,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.me = async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT u.id, u.name, u.email, u.role, u.avatar_url, u.theme_preference, u.university,
              s.xp, s.level, s.coins,
              CASE WHEN s.last_active_date >= DATE_SUB(CURDATE(), INTERVAL 1 DAY) THEN s.current_streak ELSE 0 END AS current_streak,
              s.longest_streak,
              s.plant_growth_stage, s.pet_happiness, s.pet_growth_stage
       FROM users u
       LEFT JOIN user_stats s ON s.user_id = u.id
       WHERE u.id = :userId`,
      { userId: req.user.id }
    );
    if (!rows[0]) return res.status(404).json({ success: false, message: 'User not found.' });
    res.json({ success: true, user: rows[0] });
  } catch (err) {
    next(err);
  }
};

// GET /api/auth/config — tells the login page whether to show the Google button (and with which client id).
exports.publicConfig = (req, res) => {
  res.json({
    success: true,
    googleEnabled: isGoogleEnabled(),
    googleClientId: isGoogleEnabled() ? getClientId() : null,
    googleSignupRequired: process.env.REQUIRE_GOOGLE_SIGNUP === 'true',
  });
};

// POST /api/auth/google  { credential }
// Logs in (or creates) a student from a Google-verified email address.
exports.googleLogin = async (req, res, next) => {
  try {
    let profile;
    try {
      profile = await verifyGoogleCredential(req.body.credential);
    } catch (err) {
      if (err.status) return res.status(err.status).json({ success: false, message: err.message });
      throw err;
    }

    // The password signup normalises emails (lower-case, Gmail dots/+tags removed), so look for
    // an existing account under both the raw and the normalised form.
    const normalised = validator.normalizeEmail(profile.email) || profile.email;

    let [rows] = await pool.query(`SELECT * FROM users WHERE google_id = :googleId LIMIT 1`, { googleId: profile.googleId });
    let user = rows[0];

    if (!user) {
      [rows] = await pool.query(
        `SELECT * FROM users WHERE email IN (:raw, :normalised) ORDER BY (email = :raw) DESC LIMIT 1`,
        { raw: profile.email, normalised }
      );
      user = rows[0];
    }

    if (user) {
      if (!user.is_active) {
        return res.status(403).json({ success: false, message: 'This account has been deactivated.' });
      }
      if (user.google_id && user.google_id !== profile.googleId) {
        await logAudit(user.id, 'GOOGLE_LOGIN_MISMATCH', `Google id mismatch for ${profile.email}`, req.ip);
        return res.status(409).json({
          success: false,
          message: 'This email is already linked to a different Google account.',
        });
      }
      // Link the Google identity to the existing account (the email is Google-verified).
      await pool.query(
        `UPDATE users
         SET google_id = :googleId, email_verified = 1,
             avatar_url = COALESCE(avatar_url, :avatar)
         WHERE id = :id`,
        { googleId: profile.googleId, avatar: profile.picture && profile.picture.length <= 255 ? profile.picture : null, id: user.id }
      );
      await logAudit(user.id, 'GOOGLE_LOGIN_SUCCESS', `Google login for ${profile.email}`, req.ip);
    } else {
      // First visit: create a student account. A random password hash keeps the NOT NULL column
      // satisfied while making password login impossible until the student sets one.
      const randomHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), SALT_ROUNDS);
      const [result] = await pool.query(
        `INSERT INTO users (name, email, password_hash, role, avatar_url, google_id, email_verified, auth_provider)
         VALUES (:name, :email, :hash, 'student', :avatar, :googleId, 1, 'google')`,
        {
          name: profile.name,
          email: normalised,
          hash: randomHash,
          avatar: profile.picture && profile.picture.length <= 255 ? profile.picture : null,
          googleId: profile.googleId,
        }
      );
      await pool.query(`INSERT INTO user_stats (user_id) VALUES (:userId)`, { userId: result.insertId });
      await logAudit(result.insertId, 'REGISTER_GOOGLE', `New student registered via Google: ${profile.email}`, req.ip);
      [rows] = await pool.query(`SELECT * FROM users WHERE id = :id`, { id: result.insertId });
      user = rows[0];
    }

    const token = signToken(user);
    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatarUrl: user.avatar_url,
        themePreference: user.theme_preference,
      },
    });
  } catch (err) {
    next(err);
  }
};
