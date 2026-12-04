const jwt = require('jsonwebtoken');

/**
 * Verifies JWT from Authorization header (Bearer token).
 * Attaches decoded user payload to req.user.
 */
function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, code: 'AUTH_REQUIRED', message: 'No token provided.' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded; // { id, role, email }
    next();
  } catch (err) {
    return res.status(401).json({ success: false, code: 'AUTH_INVALID', message: 'Invalid or expired token.' });
  }
}

/**
 * Restricts a route to specific roles.
 * Usage: requireRole('admin', 'counselor')
 */
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Access denied for your role.' });
    }
    next();
  };
}

module.exports = { requireAuth, requireRole };
