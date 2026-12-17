import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { adminStore, loginLogStore } from '../data/dataStore.js';
import { sendAdminCustomEmail } from '../services/emailService.js';

const JWT_SECRET = process.env.JWT_SECRET || 'buyandbye_jwt_secret_key_2026_super_secure';
const DEFAULT_ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'therahulmuthuraman@gmail.com').trim().toLowerCase();
const DEFAULT_ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';

function sanitizeAdmin(adminDoc) {
  if (!adminDoc) return null;
  const { password_tray: _password, ...safeAdmin } = adminDoc;
  return safeAdmin;
}

async function verifyPassword(plainPassword, storedPassword) {
  if (!storedPassword) return false;
  if (/^\$2[aby]\$/.test(storedPassword)) {
    return bcrypt.compare(plainPassword, storedPassword);
  }
  return plainPassword === storedPassword;
}

async function ensureDefaultAdminRecord(email) {
  if (email !== DEFAULT_ADMIN_EMAIL) return null;
  const existing = await adminStore.findByEmail(DEFAULT_ADMIN_EMAIL);
  if (existing) return existing;

  const hashedPassword = await bcrypt.hash(DEFAULT_ADMIN_PASSWORD, 10);
  try {
    return await adminStore.create({
      username: 'admin',
      password: hashedPassword,
      name: 'Rahul Muthuraman',
      email: DEFAULT_ADMIN_EMAIL,
      role: 'Super Administrator',
      avatar: '',
    });
  } catch {
    return {
      admin_id: 1,
      username: 'admin',
      password_tray: hashedPassword,
      name: 'Rahul Muthuraman',
      email: DEFAULT_ADMIN_EMAIL,
      role: 'Super Administrator',
      avatar: '',
    };
  }
}

export const authController = {
  /**
   * Administrator Email & Password Login
   * POST /api/auth/login
   */
  async login(req, res, next) {
    try {
      const rawEmail = req.body?.email || req.body?.identifier || req.body?.username || '';
      const rawPassword = req.body?.password || '';
      const cleanIdentifier = String(rawEmail).trim();
      const password = String(rawPassword);

      if (!cleanIdentifier || !password) {
        return res.status(400).json({
          success: false,
          message: 'Email ID and password are required.',
        });
      }

      const normalizedEmail = cleanIdentifier.toLowerCase();
      let adminRecord = normalizedEmail.includes('@')
        ? await adminStore.findByEmail(normalizedEmail)
        : await adminStore.findByUsername(cleanIdentifier);

      if (!adminRecord && normalizedEmail === DEFAULT_ADMIN_EMAIL) {
        adminRecord = await ensureDefaultAdminRecord(normalizedEmail);
      }

      const loginTime = new Date().toISOString();
      const passwordValid = adminRecord
        ? await verifyPassword(password, adminRecord.password_tray)
        : false;

      if (!adminRecord || !passwordValid) {
        try {
          await loginLogStore.create({
            name: adminRecord?.name || cleanIdentifier,
            email: adminRecord?.email || normalizedEmail,
            status: 'login_failed',
            ip: req.ip || '',
            login_at: loginTime,
          });
        } catch (logErr) {
          console.warn('[AuthController] loginLogStore.create failed:', logErr.message);
        }

        return res.status(401).json({
          success: false,
          message: 'Invalid Email ID or password.',
        });
      }

      try {
        await loginLogStore.create({
          name: adminRecord.name || adminRecord.username || adminRecord.email,
          email: adminRecord.email,
          status: 'login_success',
          ip: req.ip || '',
          login_at: loginTime,
        });
      } catch (logErr) {
        console.warn('[AuthController] loginLogStore.create failed:', logErr.message);
      }

      const safeAdmin = {
        ...sanitizeAdmin(adminRecord),
        last_login_at: loginTime,
      };

      const token = jwt.sign(
        {
          id: adminRecord.admin_id || 1,
          username: adminRecord.username || 'admin',
          name: adminRecord.name || 'Administrator',
          email: adminRecord.email,
          role: adminRecord.role || 'Administrator',
        },
        JWT_SECRET,
        { expiresIn: '7d' }
      );

      return res.json({
        success: true,
        message: `Welcome, ${safeAdmin.name || safeAdmin.email}! Access granted to BuyAndBye Admin Portal.`,
        token,
        loginRecord: { name: safeAdmin.name, email: safeAdmin.email, login_at: loginTime },
        admin: safeAdmin,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Disabled — single admin portal, no public registration
   * POST /api/auth/register
   */
  async register(req, res) {
    return res.status(403).json({
      success: false,
      message: 'Administrator registration is disabled.',
    });
  },

  /**
   * Get current session profile
   * GET /api/auth/me
   */
  async me(req, res, next) {
    try {
      if (!req.user) {
        return res.status(401).json({ success: false, message: 'Not authenticated' });
      }
      const dbAdmin =
        (req.user.email && (await adminStore.findByEmail(req.user.email))) ||
        (req.user.admin_id && (await adminStore.findById(req.user.admin_id)));

      return res.json({
        success: true,
        admin: dbAdmin ? sanitizeAdmin(dbAdmin) : req.user,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Update admin profile (name, username, avatar)
   * PUT /api/auth/profile
   */
  async updateProfile(req, res, next) {
    try {
      const { name, username, avatar } = req.body;
      const updates = {
        ...(name !== undefined && { name: String(name).trim() }),
        ...(username !== undefined && { username: String(username).trim() }),
        ...(avatar !== undefined && { avatar }),
      };

      const existing =
        (req.user?.email && (await adminStore.findByEmail(req.user.email))) ||
        (req.user?.admin_id && (await adminStore.findById(req.user.admin_id)));

      let updatedDoc = null;
      if (existing?.admin_id && Object.keys(updates).length > 0) {
        updatedDoc = await adminStore.update(existing.admin_id, updates);
      }

      const updatedAdmin = updatedDoc
        ? sanitizeAdmin(updatedDoc)
        : {
            ...(req.user || {}),
            ...updates,
            email: req.user?.email || DEFAULT_ADMIN_EMAIL,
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
   * Change authenticated administrator password
   * POST /api/auth/change-password
   */
  async changePassword(req, res, next) {
    try {
      const currentPassword = String(req.body?.currentPassword || '');
      const newPassword = String(req.body?.newPassword || '');

      if (!currentPassword || !newPassword) {
        return res.status(400).json({
          success: false,
          message: 'Current password and new password are required.',
        });
      }

      if (newPassword.length < 6) {
        return res.status(400).json({
          success: false,
          message: 'New password must be at least 6 characters long.',
        });
      }

      const email = String(req.user?.email || DEFAULT_ADMIN_EMAIL).trim().toLowerCase();
      let adminRecord =
        (await adminStore.findByEmail(email)) ||
        (req.user?.admin_id && (await adminStore.findById(req.user.admin_id)));

      if (!adminRecord && email === DEFAULT_ADMIN_EMAIL) {
        adminRecord = await ensureDefaultAdminRecord(email);
      }

      if (!adminRecord) {
        return res.status(404).json({
          success: false,
          message: 'Administrator account not found.',
        });
      }

      const validCurrent = await verifyPassword(currentPassword, adminRecord.password_tray);
      if (!validCurrent) {
        return res.status(400).json({
          success: false,
          message: 'Current password is incorrect.',
        });
      }

      const hashedPassword = await bcrypt.hash(newPassword, 10);
      await adminStore.update(adminRecord.admin_id, { password_tray: hashedPassword });

      return res.json({
        success: true,
        message: 'Password updated successfully.',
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
};
