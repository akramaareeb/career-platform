const crypto = require('crypto');
const { CSRF_COOKIE, ACCESS_COOKIE } = require('../utils/tokens');
const { ApiError } = require('../utils/errors');

const EXEMPT = new Set([
  '/api/v1/auth/register', '/api/v1/auth/register/verify',
  '/api/v1/auth/register/resend', '/api/v1/auth/login',
  '/api/v1/auth/forgot-password', '/api/v1/auth/reset-password',
  '/api/v1/auth/verify-email',
]);

function csrfProtection(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (EXEMPT.has(req.path)) return next();
  if (!req.cookies?.[ACCESS_COOKIE]) return next(); // unauthenticated: auth layer rejects
  const cookieToken = req.cookies?.[CSRF_COOKIE] || '';
  const headerToken = req.get('x-csrf-token') || '';
  const a = Buffer.from(cookieToken);
  const b = Buffer.from(headerToken);
  if (!cookieToken || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return next(new ApiError(403, 'Invalid CSRF token. Please refresh and try again.'));
  }
  return next();
}

module.exports = { csrfProtection };
