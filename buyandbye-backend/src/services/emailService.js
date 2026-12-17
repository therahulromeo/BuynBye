import nodemailer from 'nodemailer';

let transporter = null;

const SMTP_CONNECTION_TIMEOUT_MS = 6000;
const SMTP_GREETING_TIMEOUT_MS = 6000;
const SMTP_SOCKET_TIMEOUT_MS = 8000;
const MAIL_SEND_TIMEOUT_MS = 8000;

export function getTransporter() {
  if (transporter) return transporter;

  const host = process.env.SMTP_HOST || 'smtp.gmail.com';
  const port = Number(process.env.SMTP_PORT) || 587;
  const user = (process.env.SMTP_USER || process.env.EMAIL_USER || '').trim();
  const rawPass = (process.env.SMTP_PASS || process.env.EMAIL_PASS || '').trim();
  const pass = rawPass.replace(/\s+/g, '');

  if (user && pass) {
    const timeoutOptions = {
      connectionTimeout: SMTP_CONNECTION_TIMEOUT_MS,
      greetingTimeout: SMTP_GREETING_TIMEOUT_MS,
      socketTimeout: SMTP_SOCKET_TIMEOUT_MS,
    };

    if (host.includes('gmail') || user.endsWith('@gmail.com')) {
      transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: { user, pass },
        ...timeoutOptions,
      });
    } else {
      transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
        ...timeoutOptions,
      });
    }
  }

  return transporter;
}

async function sendViaResend(mailOptions, context = '') {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  if (!apiKey) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), MAIL_SEND_TIMEOUT_MS);
  try {
    const from = (process.env.RESEND_FROM || mailOptions.from || 'BUY & BYE <onboarding@resend.dev>').trim();
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: Array.isArray(mailOptions.to) ? mailOptions.to : [mailOptions.to],
        subject: mailOptions.subject,
        text: mailOptions.text,
        html: mailOptions.html,
      }),
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.message || `Resend HTTP ${res.status}`);
    }
    console.log(`[EmailService] ✅ Email sent via Resend (${context}) to ${mailOptions.to}: ${data.id || 'ok'}`);
    return { sent: true, delivered: true, provider: 'resend', messageId: data.id };
  } catch (err) {
    console.error(`[EmailService] ❌ Resend FAILED (${context}): ${err.message}`);
    return { sent: false, delivered: false, provider: 'resend-error', error: err.message };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Attempt to send an email via Resend HTTPS API (if configured) or SMTP with strict timeouts.
 * Falls back to console logging with a clear DEV OTP notice when email delivery is unavailable.
 */
async function trySendMail(mailOptions, context = '') {
  let deliveryError = null;

  if (process.env.RESEND_API_KEY) {
    const resendRes = await sendViaResend(mailOptions, context);
    if (resendRes?.delivered) {
      return resendRes;
    }
    if (resendRes?.error) {
      deliveryError = resendRes.error;
    }
  }

  const mailer = getTransporter();

  if (mailer) {
    let timeoutHandle = null;
    try {
      const info = await Promise.race([
        mailer.sendMail(mailOptions),
        new Promise((_, reject) => {
          timeoutHandle = setTimeout(() => {
            reject(new Error(`SMTP connection timed out after ${MAIL_SEND_TIMEOUT_MS}ms (outbound SMTP port may be blocked)`));
          }, MAIL_SEND_TIMEOUT_MS);
        }),
      ]);
      clearTimeout(timeoutHandle);
      console.log(`[EmailService] ✅ Email sent (${context}) to ${mailOptions.to}: ${info.messageId}`);
      return { sent: true, delivered: true, provider: 'smtp', messageId: info.messageId };
    } catch (err) {
      clearTimeout(timeoutHandle);
      deliveryError = err.message;
      console.error(`[EmailService] ❌ SMTP FAILED (${context}): ${err.message}`);
      console.error(`[EmailService]    Code: ${err.code || 'TIMEOUT'} | ResponseCode: ${err.responseCode || 'N/A'}`);
      if (err.responseCode === 535 || err.code === 'EAUTH') {
        console.error('[EmailService] 🔑 CAUSE: Gmail App Password is invalid or revoked.');
        console.error('[EmailService]    FIX : Generate a new App Password at https://myaccount.google.com/apppasswords');
        console.error('[EmailService]         then update SMTP_PASS in buyandbye-backend/.env');
      }
      // Fall through to dev-console fallback below
    }
  } else if (!deliveryError) {
    deliveryError = 'SMTP credentials not configured';
    console.warn('[EmailService] ⚠️  No SMTP transporter — SMTP_USER/SMTP_PASS not set in .env');
  }

  // Dev fallback: log OTP to console clearly
  const otp = mailOptions._devOtp;
  const divider = '='.repeat(60);
  console.log(`\n${divider}`);
  console.log(`[EmailService / DEV FALLBACK] 📧 ${context}`);
  console.log(`  To      : ${mailOptions.to}`);
  console.log(`  Subject : ${mailOptions.subject}`);
  if (otp) {
    console.log(`  OTP     : \x1b[33m\x1b[1m${otp}\x1b[0m  ← use this in the browser`);
  }
  console.log(`${divider}\n`);
  return { sent: true, delivered: false, provider: 'dev-console', otp, error: deliveryError };
}

/**
 * Send Customer OTP Verification Email
 * @param {string} toEmail 
 * @param {string} otp 
 */
export async function sendOtpEmail(toEmail, otp) {
  const mailOptions = {
    _devOtp: otp,
    from: process.env.SMTP_FROM || '"BUY & BYE" <noreply@buyandbye.com>',
    to: toEmail,
    subject: `${otp} is your BUY & BYE Verification Code`,
    text: `Your BUY & BYE verification code is: ${otp}. It will expire in 10 minutes. Do not share this code with anyone.`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
        <div style="text-align: center; margin-bottom: 24px;">
          <h1 style="color: #0056D2; font-size: 24px; font-weight: 900; margin: 0; letter-spacing: 1px;">
            BUY <span style="color: #FFC800;">&</span> BYE
          </h1>
          <p style="color: #64748b; font-size: 13px; margin: 4px 0 0 0; text-transform: uppercase; letter-spacing: 0.5px;">Premium Men's Clothing</p>
        </div>
        <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 20px; text-align: center; margin-bottom: 24px;">
          <p style="margin: 0 0 12px 0; font-size: 14px; color: #334155; font-weight: 600;">Your One-Time Password (OTP)</p>
          <div style="font-size: 36px; font-weight: 800; letter-spacing: 6px; color: #0056D2; font-family: monospace; padding: 10px 0;">
            ${otp}
          </div>
          <p style="margin: 8px 0 0 0; font-size: 12px; color: #64748b;">Valid for the next 10 minutes</p>
        </div>
        <p style="color: #94a3b8; font-size: 12px; line-height: 1.4; margin: 0; border-top: 1px solid #f1f5f9; padding-top: 16px;">
          If you didn't request this verification code, please ignore this email. Never share your OTP with anyone.
        </p>
      </div>
    `,
  };
  return trySendMail(mailOptions, `Customer OTP → ${toEmail}`);
}

/**
 * Send Administrator Portal Access OTP Email
 * @param {string} toEmail 
 * @param {string} otp 
 * @param {string} adminName
 */
export async function sendAdminOtpEmail(
  toEmail,
  otp,
  adminName = 'Administrator',
  visitorName = '',
  attemptTime = ''
) {
  const formattedTime = attemptTime
    ? new Date(attemptTime).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'medium' })
    : new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'medium' });
  const requesterLabel = visitorName ? `${visitorName}` : 'Unknown User';

  const mailOptions = {
    _devOtp: otp,
    from: process.env.SMTP_FROM || '"BuyAndBye Security" <security@buyandbye.com>',
    to: toEmail,
    subject: `[BuyAndBye Admin] Login Alert & OTP (${otp}) - ${requesterLabel}`,
    text: `Hello ${adminName},\n\nA login attempt was initiated by "${requesterLabel}" at ${formattedTime}.\n\nYour BuyAndBye Admin Portal login verification code is: ${otp}.\n\nThis security code expires in 10 minutes.\nIf you did not authorize this login attempt, do not share the OTP.`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 540px; margin: 0 auto; padding: 28px; border: 1.5px solid #0f172a; border-radius: 14px; background-color: #ffffff;">
        <div style="background-color: #0f172a; padding: 18px 24px; border-radius: 10px; text-align: center; margin-bottom: 24px;">
          <h2 style="color: #ffffff; font-size: 20px; font-weight: 800; margin: 0; letter-spacing: 0.5px;">
            Buy<span style="color: #3b82f6;">And</span>Bye Admin Portal
          </h2>
          <p style="color: #94a3b8; font-size: 12px; margin: 4px 0 0 0; text-transform: uppercase; letter-spacing: 1px;">Security &amp; 2-Factor Authentication</p>
        </div>

        <p style="color: #1e293b; font-size: 15px; margin: 0 0 12px 0; font-weight: 600;">
          Hello ${adminName},
        </p>

        <p style="color: #475569; font-size: 14px; line-height: 1.5; margin: 0 0 16px 0;">
          A login attempt to the BuyAndBye Administrator Control Center was initiated for <code>${toEmail}</code>:
        </p>

        <div style="background-color: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px 16px; margin-bottom: 20px; font-size: 13px; color: #1e293b;">
          <div><strong>User Name:</strong> ${requesterLabel}</div>
          <div style="margin-top: 4px;"><strong>Attempt Time:</strong> ${formattedTime}</div>
        </div>

        <div style="background-color: #f1f5f9; border: 2px dashed #3b82f6; border-radius: 10px; padding: 22px; text-align: center; margin-bottom: 24px;">
          <div style="font-size: 12px; text-transform: uppercase; color: #64748b; font-weight: 700; letter-spacing: 1.5px; margin-bottom: 8px;">
            Administrator One-Time Code
          </div>
          <div style="font-size: 38px; font-weight: 900; letter-spacing: 8px; color: #1e3a8a; font-family: monospace;">
            ${otp}
          </div>
          <p style="margin: 8px 0 0 0; font-size: 12px; color: #ef4444; font-weight: 600;">
            ⏱ Valid for 10 minutes only
          </p>
        </div>

        <div style="background-color: #fef2f2; border-left: 4px solid #ef4444; padding: 12px 16px; border-radius: 6px; margin-bottom: 20px;">
          <p style="margin: 0; font-size: 12.5px; color: #991b1b; line-height: 1.45;">
            <strong>Important Security Notice:</strong> Never share this verification code with anyone. If you did not authorize this login attempt, ignore this code.
          </p>
        </div>

        <p style="color: #94a3b8; font-size: 12px; margin: 0; border-top: 1px solid #e2e8f0; padding-top: 16px;">
          BuyAndBye E-Commerce Operations &bull; Automated Security Alert
        </p>
      </div>
    `,
  };

  return trySendMail(mailOptions, `Admin OTP (${requesterLabel}) → ${toEmail}`);
}

/**
 * Send Administrator Login Notification Email
 */
export async function sendAdminLoginAlertEmail({ toEmail, visitorName, timestamp, stage = 'Login Attempt' }) {
  const formattedTime = new Date(timestamp || Date.now()).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'medium',
  });
  const displayName = visitorName || 'Unknown User';

  const mailOptions = {
    from: process.env.SMTP_FROM || '"BuyAndBye Security" <security@buyandbye.com>',
    to: toEmail,
    subject: `[BuyAndBye Admin] ${stage}: ${displayName}`,
    text: `BuyAndBye Admin Security Notification\n\nEvent: ${stage}\nUser Name: ${displayName}\nTime: ${formattedTime}\nAccount: ${toEmail}`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #cbd5e1; border-radius: 12px; background-color: #ffffff;">
        <h2 style="margin: 0 0 12px 0; color: #0f172a; font-size: 18px;">BuyAndBye Admin &bull; ${stage}</h2>
        <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; font-size: 13px; color: #1e293b;">
          <div><strong>Name Entered:</strong> ${displayName}</div>
          <div style="margin-top: 6px;"><strong>Time:</strong> ${formattedTime}</div>
          <div style="margin-top: 6px;"><strong>Status:</strong> ${stage}</div>
        </div>
      </div>
    `,
  };

  return trySendMail(mailOptions, `Admin login alert (${stage}) → ${toEmail}`);
}

/**
 * Send Customer Order Status Update Email (Triggered from buyandbye-admin)
 * @param {string} toEmail 
 * @param {object} order 
 * @param {string} newStatus 
 */
export async function sendOrderStatusEmail(toEmail, order, newStatus) {
  const statusColorMap = {
    Processing: '#2563EB',
    Shipped: '#D97706',
    Delivered: '#059669',
    Cancelled: '#DC2626',
    Pending: '#64748B',
  };

  const statusBadgeColor = statusColorMap[newStatus] || '#2563EB';
  const customerName = order.customer?.name || 'Customer';
  const orderId = order.order_id || `#${order._id || 'N/A'}`;
  const totalFormatted = `₹${Math.round(order.total_amount || 0).toLocaleString('en-IN')}`;

  const mailOptions = {
    from: process.env.SMTP_FROM || '"BUY & BYE Orders" <orders@buyandbye.com>',
    to: toEmail,
    subject: `Order Update: ${orderId} is now ${newStatus.toUpperCase()}`,
    text: `Hello ${customerName},\n\nYour BUY & BYE order ${orderId} has been updated to: ${newStatus}.\n\nTotal: ${totalFormatted}\nTracking: ${order.tracking_number || 'Available soon'}\n\nThank you for shopping with BUY & BYE!`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
        <div style="text-align: center; margin-bottom: 24px; padding-bottom: 16px; border-bottom: 1.5px solid #f1f5f9;">
          <h1 style="color: #0056D2; font-size: 26px; font-weight: 900; margin: 0; letter-spacing: 1px;">
            BUY <span style="color: #FFC800;">&</span> BYE
          </h1>
          <p style="color: #64748b; font-size: 13px; margin: 4px 0 0 0; text-transform: uppercase; letter-spacing: 0.5px;">Order Fulfillment Notification</p>
        </div>

        <p style="color: #1e293b; font-size: 16px; margin: 0 0 8px 0; font-weight: 700;">
          Hello ${customerName},
        </p>

        <p style="color: #475569; font-size: 14px; line-height: 1.5; margin: 0 0 20px 0;">
          Great news! The administrator team at <strong>BUY &amp; BYE</strong> has updated the fulfillment status of your order:
        </p>

        <div style="background-color: #f8fafc; border: 1.5px solid #e2e8f0; border-radius: 10px; padding: 20px; margin-bottom: 24px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap;">
            <span style="font-size: 13px; color: #64748b; font-weight: 600;">Order ID:</span>
            <span style="font-size: 15px; font-weight: 800; color: #0f172a; font-family: monospace;">${orderId}</span>
          </div>

          <div style="margin-bottom: 16px; text-align: center; padding: 14px; background-color: #ffffff; border-radius: 8px; border: 1px solid #e2e8f0;">
            <span style="font-size: 12px; color: #64748b; display: block; text-transform: uppercase; font-weight: 700; margin-bottom: 4px;">Current Status</span>
            <span style="display: inline-block; background-color: ${statusBadgeColor}; color: #ffffff; font-weight: 800; font-size: 16px; padding: 6px 18px; border-radius: 20px; letter-spacing: 0.5px;">
              ${newStatus.toUpperCase()}
            </span>
          </div>

          ${
            order.tracking_number
              ? `
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; font-size: 13px;">
              <span style="color: #64748b; font-weight: 600;">Airway Bill / Tracking:</span>
              <span style="font-weight: 800; color: #2563eb; font-family: monospace;">${order.tracking_number}</span>
            </div>
            `
              : ''
          }

          <div style="display: flex; justify-content: space-between; align-items: center; font-size: 13px; padding-top: 8px; border-top: 1px dashed #cbd5e1;">
            <span style="color: #64748b; font-weight: 600;">Order Total:</span>
            <span style="font-weight: 800; color: #059669; font-size: 15px;">${totalFormatted}</span>
          </div>
        </div>

        <p style="color: #64748b; font-size: 13px; line-height: 1.5; margin: 0 0 20px 0;">
          You can track this package anytime by entering the <strong>BUY &amp; BYE</strong> customer storefront and clicking <strong>Order History</strong> in the navigation bar.
        </p>

        <div style="text-align: center; border-top: 1.5px solid #f1f5f9; padding-top: 16px;">
          <p style="margin: 0; color: #94a3b8; font-size: 12px;">
            Thank you for shopping with BUY &amp; BYE Mens Clothing &bull; Support: support@buyandbye.com
          </p>
        </div>
      </div>
    `,
  };

  return trySendMail(mailOptions, `Order status (${orderId} → ${newStatus}) → ${toEmail}`);
}

/**
 * Send Direct Custom Email from Admin Portal
 * @param {string} toEmail 
 * @param {string} subject 
 * @param {string} message 
 */
export async function sendAdminCustomEmail(toEmail, subject, message) {
  const mailOptions = {
    from: process.env.SMTP_FROM || '"BuyAndBye Administrator" <admin@buyandbye.com>',
    to: toEmail,
    subject: subject || 'Notice from BuyAndBye Administrator',
    text: message,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 540px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
        <h2 style="color: #0056D2; margin: 0 0 16px 0;">BUY &amp; BYE</h2>
        <div style="font-size: 14px; color: #334155; line-height: 1.6; white-space: pre-line;">
          ${message}
        </div>
      </div>
    `,
  };

  return trySendMail(mailOptions, `Custom Admin Email → ${toEmail}`);
}
