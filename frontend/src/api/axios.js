import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT to every request automatically
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('cb_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Global session handling — only sign the student out when the SERVER says their
// login token is genuinely missing/invalid/expired (code set by the auth middleware).
// Any other 401 (e.g. a wrong password, or a failure from an AI/third-party service)
// must NOT wipe the session.
const SESSION_ERROR_CODES = ['AUTH_REQUIRED', 'AUTH_INVALID'];

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const code = error.response?.data?.code;
    const isAuthEndpoint = /\/auth\/(login|register)/.test(error.config?.url || '');
    if (status === 401 && SESSION_ERROR_CODES.includes(code) && !isAuthEndpoint) {
      localStorage.removeItem('cb_token');
      localStorage.removeItem('cb_user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
