import api from './api';
import { getStored, setStored } from './storage';

const DEFAULT_ADMIN_EMAIL = 'therahulmuthuraman@gmail.com';
const LOG_KEY = 'buyandbye_admin_login_logs';
const SESSION_KEY = 'buyandbye_admin_profile';
const TOKEN_KEY = 'buyandbye_token';

/**
 * Authentication Service for BuyAndBye Admin
 * Email ID & Password authentication -> JWT session.
 */
export const authService = {
  /**
   * Authenticate administrator with Email ID and Password.
   * @param {string} email
   * @param {string} password
   */
  async login(email, password) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const rawPassword = String(password || '');

    if (!cleanEmail) throw new Error('Please enter your Email ID.');
    if (!rawPassword) throw new Error('Please enter your password.');

    try {
      const res = await api.post('/auth/login', {
        email: cleanEmail,
        password: rawPassword,
      });

      if (res && res.token && res.admin) {
        localStorage.setItem(TOKEN_KEY, res.token);
        localStorage.setItem(SESSION_KEY, JSON.stringify(res.admin));

        const logs = getStored(LOG_KEY, []);
        logs.unshift({
          name: res.admin.name || cleanEmail,
          email: res.admin.email || cleanEmail,
          status: 'login_success',
          login_at: res.loginRecord?.login_at || new Date().toISOString(),
        });
        setStored(LOG_KEY, logs.slice(0, 50));

        return { admin: res.admin, token: res.token };
      }
      throw new Error(res?.message || 'Authentication failed.');
    } catch (err) {
      const msg = err.response?.data?.message || err.message;
      throw new Error(msg);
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
      const msg = err.response?.data?.message || err.message;
      throw new Error(msg);
    }
  },
};
