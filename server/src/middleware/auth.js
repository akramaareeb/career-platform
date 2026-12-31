const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const User = require('../models/User');
const { isAdminUser } = require('../models/User');
const { ACCESS_COOKIE } = require('../utils/tokens');
const { ApiError, asyncHandler } = require('../utils/errors');

const authenticate = asyncHandler(async (req, res, next) => {
  const token = req.cookies?.[ACCESS_COOKIE];
  if (!token) throw new ApiError(401, 'Authentication required');
  let payload;
  try {
    payload = jwt.verify(token, env.jwtAccessSecret, { algorithms: ['HS256'] });
  } catch {
    throw new ApiError(401, 'Session expired. Please log in again.');
  }
  const user = await User.findById(payload.sub).select('+refreshSessions +passwordChangedAt');
  if (!user || !user.isActive) throw new ApiError(401, 'Authentication required');
  // Immediate revocation: the session id must still exist (logout removes it).
  if (payload.sid) {
    const live = user.refreshSessions.some(
      (s) => s.sid === payload.sid && s.expiresAt > new Date(),
    );
    if (!live) throw new ApiError(401, 'Session expired. Please log in again.');
  }
  req.user = user;
  req.sessionId = payload.sid;
  next();
});

function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new ApiError(403, 'You do not have permission to do this'));
    }
    return next();
  };
}

// Admin = ADMIN role or email in ADMIN_EMAILS env (see models/User).
function requireAdmin(req, res, next) {
  if (!isAdminUser(req.user)) {
    return next(new ApiError(403, 'Admin access required'));
  }
  return next();
}

// Employer area: EMPLOYER accounts, plus admins (incl. ADMIN_EMAILS).
function requireEmployer(req, res, next) {
  if (!req.user || (req.user.role !== 'EMPLOYER' && !isAdminUser(req.user))) {
    return next(new ApiError(403, 'Employer access required'));
  }
  return next();
}

module.exports = { authenticate, authorize, requireAdmin, requireEmployer };
