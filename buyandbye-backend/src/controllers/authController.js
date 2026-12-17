import jwt from 'jsonwebtoken';
import { loginLogStore } from '../data/dataStore.js';
import { sendAdminOtpEmail, sendAdminLoginAlertEmail, sendAdminCustomEmail } from '../services/emailService.js';

const JWT_SECRET = process.env.JWT_SECRET || 'buyandbye_jwt_secret_key_2026_super_secure';
const SINGLE_ADMIN_EMAIL = 'therahulmuthuraman@gmail.com';

// In-memory OTP cache: keyed by SINGLE_ADMIN_EMAIL
const adminOtpCache = new Map();

function generateOtp() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

export const authController = {
  /**
   * Disabled — OTP-only login
   * POST /api/auth/login
   */
  async login(req, res) {
    return res.status(403).json({
      success: false,
      message: 'OTP verification is required for all administrator logins. Use /auth/admin/send-otp.',
    });
  },

  /**
   * Disabled — single admin portal, no registration
   * POST /api/auth/register
   */
  async register(req, res) {
    return res.status(403).json({
      success: false,
      message: 'Administrator registration is disabled.',
    });
  },

  /**
   * Get current session profile from JWT claims (no DB lookup needed)
   * GET /api/auth/me
   */
  async me(req, res, next) {
    try {
      if (!req.user) {
        return res.status(401).json({ success: false, message: 'Not authenticated' });
      }
      return res.json({ success: true, admin: req.user });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Update admin profile (name, avatar only — email is fixed)
   * PUT /api/auth/profile
   */
  async updateProfile(req, res, next) {
    try {
      const { name, avatar } = req.body;
      // Persist to localStorage on the backend is not needed; the profile is session-based.
      // We just echo back the updated values so the frontend can store them.
      const updatedAdmin = {
        ...(req.user || {}),
        email: SINGLE_ADMIN_EMAIL,
        ...(name !== undefined && { name }),
        ...(avatar !== undefined && { avatar }),
      };
      return res.json({
        success: true,
        message: 'Profile updated successfully',
        admin: updatedAdmin,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Change password — disabled (no password-based auth)
   * POST /api/auth/change-password
   */
  async changePassword(req, res) {
    return res.status(403).json({
      success: false,
      message: 'Password-based authentication is disabled. This portal uses OTP-only login.',
    });
  },

  /**
   * Step 1: Visitor enters their name → OTP sent to therahulmuthuraman@gmail.com
   * No admin account lookup — name is free-form, just logged.
   * POST /api/auth/admin/send-otp
   */
  async sendAdminOtp(req, res, next) {
    try {
      const rawName = req.body?.visitorName || req.body?.name || '';
      const visitorName = String(rawName).trim();

      if (!visitorName) {
        return res.status(400).json({
          success: false,
          message: 'Please enter your name before requesting an OTP.',
        });
      }

      const attemptTime = new Date().toISOString();
      const otp = generateOtp();
      const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes

      adminOtpCache.set(SINGLE_ADMIN_EMAIL, {
        otp,
        expiresAt,
        visitorName,
        attemptTime,
      });

      // Log the attempt
      try {
        await loginLogStore.create({
          name: visitorName,
          email: SINGLE_ADMIN_EMAIL,
          status: 'otp_requested',
          ip: req.ip || '',
          login_at: attemptTime,
        });
      } catch (logErr) {
        console.warn('[AuthController] loginLogStore.create failed:', logErr.message);
      }

      // Send login alert non-blocking so OTP request never waits on two sequential mail handshakes
      sendAdminLoginAlertEmail({
        toEmail: SINGLE_ADMIN_EMAIL,
        visitorName,
        timestamp: attemptTime,
        stage: 'Login Attempt (OTP Requested)',
      }).catch((err) => {
        console.warn('[AuthController] Admin login alert email failed:', err.message);
      });

      const emailResult = await sendAdminOtpEmail(
        SINGLE_ADMIN_EMAIL,
        otp,
        'Admin',
        visitorName,
        attemptTime
      );

      if (!emailResult?.delivered && process.env.NODE_ENV === 'production') {
        return res.status(503).json({
          success: false,
          message:
            'Server is online, but OTP email delivery failed or timed out (outbound SMTP is likely blocked or credentials are invalid). Configure RESEND_API_KEY in Render environment variables.',
          details: emailResult?.error || undefined,
        });
      }

      return res.json({
        success: true,
        message: `A 6-digit security verification code has been sent to ${SINGLE_ADMIN_EMAIL}.`,
        email: SINGLE_ADMIN_EMAIL,
        visitorName,
        attemptTime,
        devOtp: process.env.NODE_ENV !== 'production' ? otp : undefined,
        expiresInSeconds: 600,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Step 2: Verify OTP → issue JWT session token
   * POST /api/auth/admin/verify-otp
   */
  async verifyAdminOtp(req, res, next) {
    try {
      const rawOtp = String(req.body?.otp || '').trim();
      const rawName = String(req.body?.visitorName || req.body?.name || '').trim();

      if (!rawOtp) {
        return res.status(400).json({
          success: false,
          message: '6-digit OTP code is required.',
        });
      }

      const record = adminOtpCache.get(SINGLE_ADMIN_EMAIL);

      if (!record) {
        return res.status(400).json({
          success: false,
          message: 'No active OTP found. Please request a new code.',
        });
      }

      if (Date.now() > record.expiresAt) {
        adminOtpCache.delete(SINGLE_ADMIN_EMAIL);
        return res.status(400).json({
          success: false,
          message: 'Verification code has expired. Please request a new code.',
        });
      }

      if (record.otp !== rawOtp) {
        const failName = rawName || record.visitorName || 'Unknown';
        try {
          await loginLogStore.create({
            name: failName,
            email: SINGLE_ADMIN_EMAIL,
            status: 'otp_failed',
            ip: req.ip || '',
            login_at: new Date().toISOString(),
          });
        } catch (_) {}
        return res.status(400).json({
          success: false,
          message: 'Invalid OTP. Please check your email and try again.',
        });
      }

      // OTP verified — clear cache
      adminOtpCache.delete(SINGLE_ADMIN_EMAIL);

      const finalName = rawName || record.visitorName || 'Admin';
      const loginTime = new Date().toISOString();

      // Log successful login with the name entered
      try {
        await loginLogStore.create({
          name: finalName,
          email: SINGLE_ADMIN_EMAIL,
          status: 'login_success',
          ip: req.ip || '',
          login_at: loginTime,
        });
      } catch (logErr) {
        console.warn('[AuthController] loginLogStore.create failed:', logErr.message);
      }

      // Notify admin of successful login
      try {
        await sendAdminLoginAlertEmail({
          toEmail: SINGLE_ADMIN_EMAIL,
          visitorName: finalName,
          timestamp: loginTime,
          stage: 'Login Successful (OTP Verified)',
        });
      } catch (_) {}

      // Build session admin object (no DB record — purely session-based)
      const adminSession = {
        admin_id: 1,
        username: 'admin',
        name: finalName,
        email: SINGLE_ADMIN_EMAIL,
        role: 'Super Administrator',
        avatar: '',
        last_login_name: finalName,
        last_login_at: loginTime,
      };

      const token = jwt.sign(
        {
          id: 1,
          username: 'admin',
          name: finalName,
          email: SINGLE_ADMIN_EMAIL,
          role: 'Super Administrator',
        },
        JWT_SECRET,
        { expiresIn: '7d' }
      );

      return res.json({
        success: true,
        message: `Welcome, ${finalName}! Access granted to BuyAndBye Admin Portal.`,
        token,
        loginRecord: { name: finalName, login_at: loginTime },
        admin: adminSession,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Get Admin Login History
   * GET /api/auth/login-logs
   */
  async getLoginLogs(req, res, next) {
    try {
      const logs = await loginLogStore.getAll(50);
      return res.json({ success: true, logs });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Send Direct Custom Email from Admin via Nodemailer
   * POST /api/auth/admin/send-email
   */
  async sendDirectEmail(req, res, next) {
    try {
      const { to, subject, message } = req.body;
      if (!to || !message) {
        return res.status(400).json({
          success: false,
          message: 'Recipient email ("to") and "message" are required.',
        });
      }
      const result = await sendAdminCustomEmail(to, subject, message);
      return res.json({
        success: true,
        message: `Email successfully dispatched to ${to}`,
        result,
      });
    } catch (error) {
      next(error);
    }
  },

  // Legacy OTP stubs (kept for route compatibility)
  async sendAdminOtpLegacy(req, res, next) {
    return authController.sendAdminOtp(req, res, next);
  },
  async verifyAdminOtpLegacy(req, res, next) {
    return authController.verifyAdminOtp(req, res, next);
  },
};
