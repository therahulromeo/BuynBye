import api from './api';
import { getStored, setStored } from './storage';

const DEFAULT_ADMIN_EMAIL = 'therahulmuthuraman@gmail.com';
const LOG_KEY = 'buyandbye_admin_login_logs';
const SESSION_KEY = 'buyandbye_admin_profile';
const TOKEN_KEY = 'buyandbye_token';

function extractAuthError(err) {
  const msg = err.response?.data?.message || err.message || '';
  if (/otp verification is required|send-otp|password-based authentication is disabled|registration is disabled/i.test(msg)) {
    return new Error(
      'The connected backend server is still running an older build. Please deploy the updated buyandbye-backend (or point VITE_API_BASE_URL to the local backend).'
    );
  }
  return new Error(msg || 'Authentication request failed.');
}

function persistAdminSession(res, fallbackEmail) {
  if (!res || !res.token || !res.admin) {
    throw new Error(res?.message || 'Authentication failed.');
  }

  localStorage.setItem(TOKEN_KEY, res.token);
  localStorage.setItem(SESSION_KEY, JSON.stringify(res.admin));

  const logs = getStored(LOG_KEY, []);
  logs.unshift({
    name: res.admin.name || fallbackEmail,
    email: res.admin.email || fallbackEmail,
    status: 'login_success',
    login_at: res.loginRecord?.login_at || new Date().toISOString(),
  });
  setStored(LOG_KEY, logs.slice(0, 50));

  return { admin: res.admin, token: res.token };
}

/**
 * Authentication Service for BuyAndBye Admin
 * Email Address & Password Login and Sign Up -> JWT session.
 */
export const authService = {
  /**
   * Authenticate existing administrator with Email Address and Password.
   * @param {string} email
   * @param {string} password
   */
  async login(email, password) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const rawPassword = String(password || '');

    if (!cleanEmail) throw new Error('Please enter your Email Address.');
    if (!rawPassword) throw new Error('Please enter your password.');

    try {
      const res = await api.post('/auth/login', {
        email: cleanEmail,
        password: rawPassword,
      });
      return persistAdminSession(res, cleanEmail);
    } catch (err) {
      throw extractAuthError(err);
    }
  },

  /**
   * Create a new administrator account with Email Address and Password.
   * @param {{ name: string, email: string, password: string }} payload
   */
  async register({ name, email, password }) {
    const cleanName = String(name || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const rawPassword = String(password || '');

    if (!cleanName) throw new Error('Please enter your full name.');
    if (!cleanEmail) throw new Error('Please enter your Email Address.');
    if (rawPassword.length < 6) {
      throw new Error('Password must be at least 6 characters long.');
    }

    try {
      const res = await api.post('/auth/register', {
        name: cleanName,
        email: cleanEmail,
        password: rawPassword,
      });
      return persistAdminSession(res, cleanEmail);
    } catch (err) {
      throw extractAuthError(err);
    }
  },

  /**
   * Log out — clear all session data.
   */
  async logout() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(SESSION_KEY);
  },

  /**
   * Get current session admin profile from localStorage.
   */
  getCurrentUser() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },

  /**
   * Whether a session token exists.
   */
  isAuthenticated() {
    return !!localStorage.getItem(TOKEN_KEY);
  },

  /**
   * Update the in-session admin profile (name, username, avatar).
   */
  async updateProfile(updates) {
    try {
      const res = await api.put('/auth/profile', updates);
      if (res && res.admin) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(res.admin));
        return res.admin;
      }
    } catch {
      // Fallback: update localStorage only
    }

    const current = JSON.parse(localStorage.getItem(SESSION_KEY) || '{}');
    const updated = {
      ...current,
      ...updates,
      email: current.email || DEFAULT_ADMIN_EMAIL,
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(updated));
    return updated;
  },

  /**
   * Fetch login history.
   */
  async getLoginLogs() {
    try {
      const res = await api.get('/auth/login-logs');
      if (res && Array.isArray(res.logs)) return res.logs;
    } catch {
      // Fallback
    }
    return getStored(LOG_KEY, []);
  },

  /**
   * Change administrator password.
   */
  async changePassword(currentPassword, newPassword) {
    try {
      const res = await api.post('/auth/change-password', {
        currentPassword,
        newPassword,
      });
      if (!res?.success) {
        throw new Error(res?.message || 'Failed to update password.');
      }
      return res;
    } catch (err) {
      throw extractAuthError(err);
    }
  },
};
