import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  ShoppingBasket,
  User,
  Mail,
  AlertCircle,
  KeyRound,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../services/api';
import Button from '../components/common/Button';

const ADMIN_EMAIL = 'therahulmuthuraman@gmail.com';

const Login = () => {
  const { sendAdminOtp, verifyAdminOtp, isAuthenticated } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  // Always asked fresh on every login
  const [visitorName, setVisitorName] = useState('');

  // Email OTP States (Mandatory 2FA via Nodemailer)
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devOtp, setDevOtp] = useState('');
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');

  // Resend OTP countdown effect
  useEffect(() => {
    let interval = null;
    if (resendTimer > 0) {
      interval = setInterval(() => {
        setResendTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [resendTimer]);

  // Redirect if already logged in
  useEffect(() => {
    if (isAuthenticated) {
      const from = location.state?.from?.pathname || '/dashboard';
      navigate(from, { replace: true });
    }
  }, [isAuthenticated, navigate, location]);

  // Wake up Render server in background while the user enters their name
  useEffect(() => {
    if (isAuthenticated) return;
    api.get('/health', { timeout: 45000 }).catch(() => {
      // Ignore silent wake-up failure; actual login click will surface any error
    });
  }, [isAuthenticated]);

  const handleResetStep = () => {
    setOtpSent(false);
    setOtpCode('');
    setDevOtp('');
    setErrorMessage('');
  };

  const handleSendAdminOtp = async (e) => {
    if (e) e.preventDefault();
    setErrorMessage('');
    const cleanName = visitorName.trim();
    if (!cleanName) {
      setErrorMessage('Please enter your name before continuing.');
      return;
    }

    setSendingOtp(true);
    try {
      const res = await sendAdminOtp(cleanName);
      if (res?.success) {
        setOtpSent(true);
        if (res.devOtp) setDevOtp(res.devOtp);
        setResendTimer(60);
        toast.success(`Security OTP & login alert sent to ${ADMIN_EMAIL}`, 'Verification Code Sent');
      } else {
        setErrorMessage(res?.message || 'Failed to dispatch verification code.');
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to connect to authentication server.');
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyAdminOtp = async (e) => {
    if (e) e.preventDefault();
    setErrorMessage('');
    const cleanName = visitorName.trim();
    const cleanOtp = otpCode.trim();

    if (!cleanName) {
      setErrorMessage('Please enter your name.');
      return;
    }
    if (cleanOtp.length !== 6) {
      setErrorMessage('Please enter the complete 6-digit OTP code sent to the admin email.');
      return;
    }

    setVerifyingOtp(true);
    try {
      await verifyAdminOtp(cleanName, cleanOtp, true);
      toast.success(`Welcome, ${cleanName}! Access granted.`, 'Authentication Successful');
      const from = location.state?.from?.pathname || '/dashboard';
      navigate(from, { replace: true });
    } catch (err) {
      setErrorMessage(err.message || 'Invalid or expired verification code.');
    } finally {
      setVerifyingOtp(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: '#0f172a',
        backgroundImage: 'radial-gradient(circle at 50% 0%, #1e293b 0%, #0f172a 75%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'var(--spacing-4)',
        position: 'relative',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '460px',
          backgroundColor: '#ffffff',
          borderRadius: 'var(--radius-xl)',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.45)',
          overflow: 'hidden',
          border: '1px solid rgba(255, 255, 255, 0.1)',
        }}
      >
        {/* Brand Banner */}
        <div
          style={{
            padding: 'var(--spacing-6) var(--spacing-6) var(--spacing-4)',
            textAlign: 'center',
            backgroundColor: '#f8fafc',
            borderBottom: '1px solid var(--color-border-default)',
          }}
        >
          <div
            style={{
              width: '52px',
              height: '52px',
              borderRadius: 'var(--radius-lg)',
              backgroundColor: 'var(--color-primary)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#ffffff',
              boxShadow: '0 8px 16px -2px rgba(37, 99, 235, 0.35)',
              marginBottom: 'var(--spacing-2)',
            }}
          >
            <ShoppingBasket size={26} />
          </div>
          <h1
            style={{
              fontSize: 'var(--font-size-xl)',
              fontWeight: 700,
              color: 'var(--color-text-primary)',
              margin: 0,
            }}
          >
            Buy<span style={{ color: 'var(--color-primary)' }}>And</span>Bye Admin
          </h1>
          <p
            style={{
              fontSize: 'var(--font-size-xs)',
              color: 'var(--color-text-muted)',
              marginTop: '4px',
              marginBottom: 0,
            }}
          >
            Single Administrator Portal &bull; Mandatory OTP Verification
          </p>
        </div>

        {/* Form Content */}
        <div style={{ padding: 'var(--spacing-6)' }}>
          {errorMessage && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 'var(--spacing-2)',
                padding: 'var(--spacing-3)',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-danger-bg)',
                border: '1px solid var(--color-danger-border)',
                color: 'var(--color-danger-text)',
                fontSize: 'var(--font-size-xs)',
                marginBottom: 'var(--spacing-4)',
              }}
              role="alert"
            >
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>{errorMessage}</span>
            </div>
          )}

          {!otpSent ? (
            <form onSubmit={handleSendAdminOtp}>
              <div
                style={{
                  backgroundColor: '#eff6ff',
                  border: '1px solid #bfdbfe',
                  borderRadius: 'var(--radius-md)',
                  padding: '12px 14px',
                  marginBottom: 'var(--spacing-4)',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '10px',
                }}
              >
                <ShieldCheck size={20} color="var(--color-primary)" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div style={{ fontSize: '0.75rem', color: '#1e3a8a', lineHeight: 1.45 }}>
                  Enter your name to log in. Every login attempt notifies <strong>{ADMIN_EMAIL}</strong> and requires a 6-digit OTP verification code.
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="visitorName">
                  Your Name <span className="required">*</span>
                </label>
                <div style={{ position: 'relative' }}>
                  <User
                    size={16}
                    style={{
                      position: 'absolute',
                      left: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--color-text-subtle)',
                    }}
                  />
                  <input
                    id="visitorName"
                    type="text"
                    className="form-input"
                    style={{ paddingLeft: '36px' }}
                    value={visitorName}
                    onChange={(e) => setVisitorName(e.target.value)}
                    placeholder="Enter your full name"
                    required
                    autoFocus
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="adminEmail">
                  Administrator Email
                </label>
                <div style={{ position: 'relative' }}>
                  <Mail
                    size={16}
                    style={{
                      position: 'absolute',
                      left: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--color-text-subtle)',
                    }}
                  />
                  <input
                    id="adminEmail"
                    type="email"
                    className="form-input"
                    style={{ paddingLeft: '36px', backgroundColor: '#f8fafc', color: 'var(--color-text-secondary)' }}
                    value={ADMIN_EMAIL}
                    readOnly
                    disabled
                  />
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={sendingOtp}
                style={{ width: '100%', marginTop: 'var(--spacing-3)' }}
                icon={KeyRound}
              >
                Send Security OTP
              </Button>
            </form>
          ) : (
            <form onSubmit={handleVerifyAdminOtp}>
              <div
                style={{
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: 'var(--radius-md)',
                  padding: '12px 14px',
                  marginBottom: 'var(--spacing-4)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>
                    Signing in as {visitorName} &bull; OTP Sent To
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.85rem', color: 'var(--color-text-primary)' }}>
                    {ADMIN_EMAIL}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleResetStep}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--color-primary)',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    textDecoration: 'underline',
                  }}
                >
                  Change
                </button>
              </div>

              {devOtp && (
                <div
                  onClick={() => setOtpCode(devOtp)}
                  style={{
                    background: '#fef3c7',
                    border: '1px dashed #f59e0b',
                    borderRadius: 'var(--radius-md)',
                    padding: '8px 12px',
                    marginBottom: 'var(--spacing-4)',
                    cursor: 'pointer',
                    fontSize: '0.75rem',
                    color: '#92400e',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                  title="Click to auto-fill code"
                >
                  <span>Demo Security OTP: <strong>{devOtp}</strong></span>
                  <span style={{ textDecoration: 'underline', fontWeight: 700 }}>Click to fill</span>
                </div>
              )}

              <div className="form-group">
                <label className="form-label" htmlFor="otpCode">
                  6-Digit Email Verification Code <span className="required">*</span>
                </label>
                <div style={{ position: 'relative' }}>
                  <KeyRound
                    size={16}
                    style={{
                      position: 'absolute',
                      left: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--color-text-subtle)',
                    }}
                  />
                  <input
                    id="otpCode"
                    type="text"
                    maxLength="6"
                    className="form-input"
                    style={{
                      paddingLeft: '36px',
                      letterSpacing: '4px',
                      textAlign: 'center',
                      fontWeight: 800,
                      fontSize: '1.15rem',
                    }}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                    required
                    autoFocus
                  />
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={verifyingOtp}
                disabled={otpCode.length !== 6}
                style={{ width: '100%', marginTop: 'var(--spacing-3)' }}
                icon={CheckCircle2}
              >
                Verify OTP &amp; Access Dashboard
              </Button>

              <div
                style={{
                  textAlign: 'center',
                  marginTop: 'var(--spacing-3)',
                  fontSize: 'var(--font-size-xs)',
                  color: 'var(--color-text-muted)',
                }}
              >
                Didn&apos;t receive email code?{' '}
                {resendTimer > 0 ? (
                  <span style={{ fontWeight: 600 }}>Resend in {resendTimer}s</span>
                ) : (
                  <button
                    type="button"
                    onClick={handleSendAdminOtp}
                    disabled={sendingOtp}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--color-primary)',
                      fontWeight: 600,
                      cursor: 'pointer',
                      padding: 0,
                      textDecoration: 'underline',
                    }}
                  >
                    Resend Code
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default Login;
