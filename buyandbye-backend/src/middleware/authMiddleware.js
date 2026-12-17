import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'buyandbye_jwt_secret_key_2026_super_secure';
const SINGLE_ADMIN_EMAIL = 'therahulmuthuraman@gmail.com';

/**
 * Authenticate requests using JWT Bearer token.
 * No database lookup — the session is fully JWT-encoded.
 */
export async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Authentication token missing or invalid format. Please log in.',
      });
    }

    const token = authHeader.split(' ')[1];

    // Dev token fallback (fake-jwt-token-*)
    if (token.startsWith('fake-jwt-token-')) {
      req.user = {
        admin_id: 1,
        username: 'admin',
        name: 'Admin',
        email: SINGLE_ADMIN_EMAIL,
        role: 'Super Administrator',
        avatar: '',
      };
      return next();
    }

    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      req.user = {
        admin_id: decoded.id || 1,
        username: decoded.username || 'admin',
        name: decoded.name || 'Admin',
        email: decoded.email || SINGLE_ADMIN_EMAIL,
        role: decoded.role || 'Super Administrator',
        avatar: decoded.avatar || '',
      };
      return next();
    } catch (jwtErr) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired session token. Please log in again.',
      });
    }
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Authentication internal error',
      error: error.message,
    });
  }
}

/**
 * Optional authentication: attaches user if token present, doesn't block if not.
 */
export async function optionalAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }
  return authenticate(req, res, next);
}
