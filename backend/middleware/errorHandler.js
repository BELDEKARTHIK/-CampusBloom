// Centralized error handler — keeps error shape consistent across the API.
function errorHandler(err, req, res, next) {
  console.error('🔥 Error:', err.message);

  // 401 is reserved for the auth middleware (which responds directly). An error
  // bubbling up from a controller/library must never look like "logged out".
  let status = err.status || 500;
  if (status === 401 || status === 403) status = 500;
  // Missing table/column = migrations haven't been applied. Say how to fix it.
  if (err.code === 'ER_NO_SUCH_TABLE' || err.code === 'ER_BAD_FIELD_ERROR') {
    return res.status(500).json({
      success: false,
      message: 'The database is missing a table or column. Run "npm run db:setup" in the backend folder, then restart the server.',
    });
  }

  const message =
    process.env.NODE_ENV === 'production' && status === 500
      ? 'Something went wrong on our end. Please try again.'
      : err.message;

  res.status(status).json({ success: false, message });
}

function notFound(req, res) {
  res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found.` });
}

module.exports = { errorHandler, notFound };
