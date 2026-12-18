import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  ShoppingBasket,
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  AlertCircle,
  LogIn,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../services/api';
import Button from '../components/common/Button';

const Login = ({ initialMode = 'login' }) => {
  const { login, register, isAuthenticated } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [mode, setMode] = useState(initialMode); // 'login' | 'signup'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    setMode(initialMode);
    setErrorMessage('');
  }, [initialMode]);

  // Redirect if already logged in
  useEffect(() => {
    if (isAuthenticated) {
      const from = location.state?.from?.pathname || '/dashboard';
      navigate(from, { replace: true });
    }
  }, [isAuthenticated, navigate, location]);

  // Wake up Render server in background while the user enters credentials
  useEffect(() => {
    if (isAuthenticated) return;
    api.get('/health', { timeout: 45000 }).catch(() => {
      // Ignore silent wake-up failure; actual form submit will surface any error
    });
  }, [isAuthenticated]);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setErrorMessage('');
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
    navigate(nextMode === 'signup' ? '/signup' : '/login', { replace: true });
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    setErrorMessage('');

    const cleanEmail = email.trim();
    const cleanName = name.trim();

    if (mode === 'signup' && !cleanName) {
      setErrorMessage('Please enter your full name.');
      return;
    }
    if (!cleanEmail) {
      setErrorMessage('Please enter your Email Address.');
      return;
    }
    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }
    if (mode === 'signup') {
      if (password.length < 6) {
        setErrorMessage('Password must be at least 6 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMessage('Password and confirm password do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'signup') {
        const result = await register({
          name: cleanName,
          email: cleanEmail,
          password,
        });
        toast.success(
          `Account created for ${result?.admin?.name || cleanEmail}!`,
          'Admin Account Created'
        );
      } else {
        const result = await login(cleanEmail, password);
        toast.success(
          `Welcome back, ${result?.admin?.name || cleanEmail}!`,
          'Sign In Successful'
        );
      }

      const from = location.state?.from?.pathname || '/dashboard';
      navigate(from, { replace: true });
    } catch (err) {
      setErrorMessage(
        err.message ||
          (mode === 'signup'
            ? 'Failed to create administrator account.'
            : 'Invalid Email Address or password.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const isSignup = mode === 'signup';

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
            Administrator Portal &bull;{' '}
            {isSignup ? 'Create an Admin Account' : 'Sign in with Email Address & Password'}
          </p>
        </div>

        {/* Form Content */}
        <div style={{ padding: 'var(--spacing-6)' }}>
          {/* Mode Tabs: Sign In / Sign Up */}
          <div
            role="tablist"
            aria-label="Administrator authentication mode"
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '6px',
              padding: '4px',
              backgroundColor: '#f1f5f9',
              borderRadius: 'var(--radius-md)',
              marginBottom: 'var(--spacing-5)',
            }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={!isSignup}
              onClick={() => switchMode('login')}
              style={{
                padding: '8px 12px',
                borderRadius: 'calc(var(--radius-md) - 2px)',
                border: 'none',
                backgroundColor: !isSignup ? '#ffffff' : 'transparent',
                color: !isSignup ? 'var(--color-text-primary)' : 'var(--color-text-muted)',
                fontWeight: !isSignup ? 700 : 600,
                fontSize: 'var(--font-size-sm)',
                boxShadow: !isSignup ? '0 1px 3px rgba(15, 23, 42, 0.1)' : 'none',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isSignup}
              onClick={() => switchMode('signup')}
              style={{
                padding: '8px 12px',
                borderRadius: 'calc(var(--radius-md) - 2px)',
                border: 'none',
                backgroundColor: isSignup ? '#ffffff' : 'transparent',
                color: isSignup ? 'var(--color-text-primary)' : 'var(--color-text-muted)',
                fontWeight: isSignup ? 700 : 600,
                fontSize: 'var(--font-size-sm)',
                boxShadow: isSignup ? '0 1px 3px rgba(15, 23, 42, 0.1)' : 'none',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              Sign Up
            </button>
          </div>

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

          <form onSubmit={handleSubmit}>
            {isSignup && (
              <div className="form-group">
                <label className="form-label" htmlFor="adminName">
                  Full Name <span className="required">*</span>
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
                    id="adminName"
                    type="text"
                    className="form-input"
                    style={{ paddingLeft: '36px' }}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your full name"
                    autoComplete="name"
                    required
                    autoFocus
                  />
                </div>
              </div>
            )}

            <div className="form-group">
              <label className="form-label" htmlFor="adminEmail">
                Email Address <span className="required">*</span>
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
                  style={{ paddingLeft: '36px' }}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter administrator email"
                  autoComplete="email"
                  required
                  autoFocus={!isSignup}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="adminPassword">
                Password <span className="required">*</span>
              </label>
              <div style={{ position: 'relative' }}>
                <Lock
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
                  id="adminPassword"
                  type={showPassword ? 'text' : 'password'}
                  className="form-input"
                  style={{ paddingLeft: '36px', paddingRight: '40px' }}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isSignup ? 'Minimum 6 characters' : 'Enter your password'}
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  style={{
                    position: 'absolute',
                    right: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    padding: '4px',
                    cursor: 'pointer',
                    color: 'var(--color-text-subtle)',
                    display: 'inline-flex',
                    alignItems: 'center',
                  }}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {isSignup && (
              <div className="form-group">
                <label className="form-label" htmlFor="adminConfirmPassword">
                  Confirm Password <span className="required">*</span>
                </label>
                <div style={{ position: 'relative' }}>
                  <Lock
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
                    id="adminConfirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    className="form-input"
                    style={{ paddingLeft: '36px', paddingRight: '40px' }}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    autoComplete="new-password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    style={{
                      position: 'absolute',
                      right: '10px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      padding: '4px',
                      cursor: 'pointer',
                      color: 'var(--color-text-subtle)',
                      display: 'inline-flex',
                      alignItems: 'center',
                    }}
                  >
                    {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={submitting}
              style={{ width: '100%', marginTop: 'var(--spacing-3)' }}
              icon={isSignup ? UserPlus : LogIn}
            >
              {isSignup ? 'Create Admin Account' : 'Sign In to Dashboard'}
            </Button>
          </form>

          <div
            style={{
              textAlign: 'center',
              marginTop: 'var(--spacing-4)',
              fontSize: 'var(--font-size-xs)',
              color: 'var(--color-text-muted)',
            }}
          >
            {isSignup ? (
              <>
                Already have an admin account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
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
                  Sign In
                </button>
              </>
            ) : (
              <>
                Need a new admin account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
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
                  Create Account
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
