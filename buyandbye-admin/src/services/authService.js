import api from './api';
import { getStored, setStored } from './storage';

const ADMIN_EMAIL = 'therahulmuthuraman@gmail.com';
const LOG_KEY = 'buyandbye_admin_login_logs';
const SESSION_KEY = 'buyandbye_admin_profile';
const TOKEN_KEY = 'buyandbye_token';

/**
 * Authentication Service for BuyAndBye Admin
 * OTP-only login — no stored admin accounts, no password matching.
 * Every login: visitor enters name → OTP to therahulmuthuraman@gmail.com → JWT session.
 */
export const authService = {
  /**
   * Step 1: Request OTP for the fixed admin email.
   * @param {string} visitorName  — free-form name entered by whoever is logging in
   */
  async sendAdminOtp(visitorName) {
    const cleanName = String(visitorName || '').trim();
    if (!cleanName) throw new Error('Please enter your name before requesting an OTP.');

    try {
      const res = await api.post('/auth/admin/send-otp', {
        visitorName: cleanName,
      });
      return res;
    } catch (err) {
      const msg = err.response?.data?.message || err.message;
      throw new Error(msg);
    }
  },

  /**
   * Step 2: Verify OTP → receive JWT and admin session object.
   * @param {string} visitorName
   * @param {string} otp
   */
  async verifyAdminOtp(visitorName, otp) {
    const cleanName = String(visitorName || '').trim();
    const cleanOtp = String(otp || '').trim();

    try {
      const res = await api.post('/auth/admin/verify-otp', {
        visitorName: cleanName,
        otp: cleanOtp,
      });

      if (res && res.token) {
        localStorage.setItem(TOKEN_KEY, res.token);
        localStorage.setItem(SESSION_KEY, JSON.stringify(res.admin));

        // Append to local login log
        const logs = getStored(LOG_KEY, []);
        logs.unshift({
          name: cleanName,
          email: ADMIN_EMAIL,
          status: 'login_success',
          login_at: res.loginRecord?.login_at || new Date().toISOString(),
        });
        setStored(LOG_KEY, logs.slice(0, 50));

        return { admin: res.admin, token: res.token };
      }
      throw new Error(res?.message || 'Verification failed');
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
   * Update the in-session admin profile (name, avatar).
   * Email is always fixed to ADMIN_EMAIL.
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
    const updated = { ...current, ...updates, email: ADMIN_EMAIL };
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
   * Change password — disabled in OTP-only mode.
   */
  async changePassword() {
    throw new Error('Password-based authentication is disabled. This portal uses OTP-only login.');
  },
};
