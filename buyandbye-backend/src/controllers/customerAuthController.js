import { sendOtpEmail } from '../services/emailService.js';
import { isMongoConnected } from '../config/db.js';
import Customer from '../models/Customer.js';
import Order from '../models/Order.js';
import { customerStore } from '../data/dataStore.js';

// In-memory OTP storage: email -> { otp, expiresAt, attempts, maxAttempts }
const otpStore = new Map();

export const customerAuthController = {
  /**
   * Check whether email or phone number is already registered in the database
   * POST /api/auth/customer/check-duplicate
   */
  async checkDuplicate(req, res, next) {
    try {
      const { email, phone } = req.body;
      const cleanEmail = (email || '').trim().toLowerCase();
      const cleanPhone = (phone || '').replace(/\D/g, '').slice(-10);

      if (!cleanEmail && !cleanPhone) {
        return res.json({
          success: true,
          alreadyRegistered: false,
        });
      }

      let existing = null;
      let matchedBy = null;

      // 1. Check MongoDB Customer collection
      if (isMongoConnected()) {
        if (cleanEmail) {
          existing = await Customer.findOne({
            email: new RegExp(`^${cleanEmail}$`, 'i'),
          }).lean();
          if (existing) matchedBy = 'email';
        }

        if (!existing && cleanPhone) {
          existing = await Customer.findOne({
            phone: new RegExp(cleanPhone),
          }).lean();
          if (existing) matchedBy = 'phone';
        }

        // Also check if any past Order has this email or phone
        if (!existing && cleanEmail) {
          const ord = await Order.findOne({
            'customer.email': new RegExp(`^${cleanEmail}$`, 'i'),
          }).lean();
          if (ord?.customer) {
            existing = {
              email: ord.customer.email || cleanEmail,
              phone: ord.customer.phone || '',
              name: ord.customer.name || '',
            };
            matchedBy = 'email';
          }
        }

        if (!existing && cleanPhone) {
          const ord = await Order.findOne({
            'customer.phone': new RegExp(cleanPhone),
          }).lean();
          if (ord?.customer) {
            existing = {
              email: ord.customer.email || '',
              phone: ord.customer.phone || cleanPhone,
              name: ord.customer.name || '',
            };
            matchedBy = 'phone';
          }
        }
      }

      // 2. In-memory data store fallback
      if (!existing) {
        const customers = await customerStore.getAll();
        if (cleanEmail) {
          const match = customers.find(
            (c) => (c.email || '').trim().toLowerCase() === cleanEmail
          );
          if (match) {
            existing = match;
            matchedBy = 'email';
          }
        }

        if (!existing && cleanPhone) {
          const match = customers.find(
            (c) => (c.phone || '').replace(/\D/g, '').slice(-10) === cleanPhone
          );
          if (match) {
            existing = match;
            matchedBy = 'phone';
          }
        }
      }

      if (existing) {
        return res.json({
          success: true,
          alreadyRegistered: true,
          matchedBy,
          message: 'Email already registered with another account',
          registeredEmail: existing.email || cleanEmail,
          registeredPhone: existing.phone || cleanPhone,
          name: existing.name || '',
        });
      }

      return res.json({
        success: true,
        alreadyRegistered: false,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Send OTP to customer's email address
   * POST /api/auth/customer/send-otp
   */
  async sendOtp(req, res, next) {
    try {
      const { email } = req.body;

      if (!email || !email.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Please provide a valid email address.',
        });
      }

      const cleanEmail = email.trim().toLowerCase();
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(cleanEmail)) {
        return res.status(400).json({
          success: false,
          message: 'Please enter a valid email address (e.g. name@example.com).',
        });
      }

      // Generate a 6-digit OTP
      const otp = Math.floor(100000 + Math.random() * 900000).toString();

      // Store in memory for 10 minutes with max 3 attempts limit
      otpStore.set(cleanEmail, {
        otp,
        expiresAt: Date.now() + 10 * 60 * 1000,
        attempts: 0,
        maxAttempts: 3,
      });

      // Send the email (or log to dev console)
      const emailResult = await sendOtpEmail(cleanEmail, otp);

      return res.json({
        success: true,
        message: `A 6-digit verification code has been sent to ${cleanEmail}.`,
        email: cleanEmail,
        // Provided for convenient local testing / inspection
        devOtp: otp,
        expiresInSeconds: 600,
        maxAttempts: 3,
        attemptsRemaining: 3,
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Verify OTP and log in / identify customer
   * POST /api/auth/customer/verify-otp
   * Maximum of 3 attempts is eligible.
   */
  async verifyOtp(req, res, next) {
    try {
      const { email, otp } = req.body;

      if (!email || !otp) {
        return res.status(400).json({
          success: false,
          message: 'Email and OTP verification code are required.',
        });
      }

      const cleanEmail = email.trim().toLowerCase();
      const cleanOtp = otp.toString().trim();

      const record = otpStore.get(cleanEmail);

      if (!record) {
        return res.status(400).json({
          success: false,
          message: 'No verification code requested for this email. Please request a new code.',
        });
      }

      if (Date.now() > record.expiresAt) {
        otpStore.delete(cleanEmail);
        return res.status(400).json({
          success: false,
          message: 'Verification code has expired. Please request a new code.',
        });
      }

      // Check if maximum 3 attempts exceeded
      if (record.attempts >= (record.maxAttempts || 3)) {
        otpStore.delete(cleanEmail);
        return res.status(400).json({
          success: false,
          maxAttemptsReached: true,
          remainingAttempts: 0,
          message: 'Maximum of 3 attempts exceeded. Please request a new verification code.',
        });
      }

      if (record.otp !== cleanOtp) {
        record.attempts = (record.attempts || 0) + 1;
        const remaining = (record.maxAttempts || 3) - record.attempts;

        if (remaining <= 0) {
          otpStore.delete(cleanEmail);
          return res.status(400).json({
            success: false,
            maxAttemptsReached: true,
            attempts: record.attempts,
            remainingAttempts: 0,
            message: 'Invalid verification code. Maximum of 3 attempts exceeded. Please request a new verification code.',
          });
        }

        return res.status(400).json({
          success: false,
          maxAttemptsReached: false,
          attempts: record.attempts,
          remainingAttempts: remaining,
          message: `Invalid verification code. You have ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
        });
      }

      // OTP is valid! Consume it
      otpStore.delete(cleanEmail);

      // Check if customer exists in database
      let customer = null;
      let customerOrders = [];

      if (isMongoConnected()) {
        customer = await Customer.findOne({
          email: new RegExp(`^${cleanEmail}$`, 'i'),
        }).lean();

        if (customer) {
          customerOrders = await Order.find({
            $or: [
              { 'customer.id': Number(customer.customer_id) },
              { 'customer.email': new RegExp(`^${cleanEmail}$`, 'i') },
            ],
          })
            .sort({ date: -1 })
            .lean();
        }
      }

      // Fallback to customerStore if MongoDB didn't have it
      if (!customer) {
        const customers = await customerStore.getAll();
        customer = customers.find(
          (c) => (c.email || '').trim().toLowerCase() === cleanEmail
        );
      }

      if (customer) {
        return res.json({
          success: true,
          isNewUser: false,
          message: `Welcome back, ${customer.name}!`,
          customer: {
            ...customer,
            orders: customerOrders,
          },
        });
      }

      // Brand new user: email is verified, ready to complete profile
      return res.json({
        success: true,
        isNewUser: true,
        email: cleanEmail,
        message: 'Email verified successfully! Please enter your name to complete your profile.',
      });
    } catch (error) {
      next(error);
    }
  },
};
