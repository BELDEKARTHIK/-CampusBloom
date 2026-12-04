const { OAuth2Client } = require('google-auth-library');

/**
 * "Sign in with Google" support.
 *
 * The browser gets a signed Google ID token (a JWT) from Google's sign-in button and sends it to
 * POST /api/auth/google. We verify it here against Google's public keys, so nobody can fake a login:
 * the signature, expiry, issuer and audience (OUR client id) are all checked by google-auth-library.
 * We then additionally insist that Google has VERIFIED the email address.
 *
 * Setup (one time): create an OAuth Client ID of type "Web application" in Google Cloud Console,
 * add http://localhost:5173 under "Authorized JavaScript origins", and put the client id in
 * backend/.env as GOOGLE_CLIENT_ID.
 */

const PLACEHOLDER = 'your_google_client_id';

function getClientId() {
  const id = (process.env.GOOGLE_CLIENT_ID || '').trim();
  return id && !id.startsWith(PLACEHOLDER) ? id : '';
}

function isGoogleEnabled() {
  return Boolean(getClientId());
}

// Optional allow-list, e.g. GOOGLE_ALLOWED_DOMAINS=gmail.com  or  gmail.com,myuniversity.edu
function allowedDomains() {
  return (process.env.GOOGLE_ALLOWED_DOMAINS || '')
    .split(',')
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
}

let client = null;

/**
 * Verifies a Google ID token and returns the trusted profile.
 * Throws an Error with .status (400/401/403/503) and a student-safe message on any problem.
 */
async function verifyGoogleCredential(credential) {
  const clientId = getClientId();
  if (!clientId) {
    const err = new Error('Google sign-in is not set up on this server yet (GOOGLE_CLIENT_ID is missing).');
    err.status = 503;
    throw err;
  }
  if (typeof credential !== 'string' || credential.length < 20) {
    const err = new Error('Missing Google credential.');
    err.status = 400;
    throw err;
  }

  if (!client) client = new OAuth2Client(clientId);

  let payload;
  try {
    const ticket = await client.verifyIdToken({ idToken: credential, audience: clientId });
    payload = ticket.getPayload();
  } catch (e) {
    console.error('Google token verification failed:', e.message);
    const err = new Error('Google sign-in could not be verified. Please try again.');
    err.status = 401;
    throw err;
  }

  if (!payload || !payload.sub || !payload.email) {
    const err = new Error('Google did not return an email address for this account.');
    err.status = 401;
    throw err;
  }
  if (payload.email_verified !== true) {
    const err = new Error('Your Google email address is not verified. Please verify it with Google and try again.');
    err.status = 403;
    throw err;
  }

  const email = String(payload.email).trim().toLowerCase();
  const domain = email.split('@')[1] || '';
  const allow = allowedDomains();
  if (allow.length && !allow.includes(domain)) {
    const err = new Error(`Please sign in with a verified ${allow.map((d) => `@${d}`).join(' or ')} address.`);
    err.status = 403;
    throw err;
  }

  return {
    googleId: String(payload.sub),
    email,
    name: (payload.name || email.split('@')[0]).slice(0, 120),
    picture: payload.picture || null,
  };
}

module.exports = { verifyGoogleCredential, isGoogleEnabled, getClientId };
