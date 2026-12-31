const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { hashToken } = require('../models/User');
const PendingRegistration = require('../models/PendingRegistration');
const { env } = require('../config/env');
const { ApiError, asyncHandler } = require('../utils/errors');
const { issueSession, clearSessionCookies, REFRESH_COOKIE } = require('../utils/tokens');
const {
  isEmailConfigured, sendRegistrationOtpEmail, sendPasswordResetEmail,
} = require('../services/emailService');
const {
  OTP_TTL_MS, OTP_RESEND_COOLDOWN_MS, PENDING_TTL_MS,
  generateOtp, hashOtp, evaluateOtpAttempt, resendDecision,
} = require('../services/otpService');

// Registration is two steps: POST /register stores a pending registration
// (bcrypt-hashed password, HMAC-hashed OTP) and emails a 6-digit code;
// the account is created only by POST /register/verify with the correct
// code. No user, no session before verification.
function otpDeliveryMode() {
  if (isEmailConfigured()) return 'email';
  // Development only: code goes to the server console so the flow can be
  // tested locally. It is never returned in the API response.
  if (env.nodeEnv === 'development') return 'dev-console';
  return 'unavailable';
}

async function deliverOtp(pending, otp) {
  const mode = otpDeliveryMode();
  if (mode === 'email') {
    await sendRegistrationOtpEmail({ name: pending.name, email: pending.email }, otp);
  } else if (mode === 'dev-console') {
    console.log(`[dev] Registration OTP for ${pending.email}: ${otp} (email not configured)`);
  }
  return mode;
}

function otpSentResponse(res, pending, mode, status = 202) {
  const devMode = mode === 'dev-console';
  return res.status(status).json({
    success: true,
    message: devMode
      ? 'Email is not configured in this development setup, so the verification code was printed in the server console.'
      : 'We sent a 6-digit verification code to your email. Enter it to finish creating your account.',
    email: pending.email,
    emailConfigured: mode === 'email',
    devMode,
    expiresInSeconds: Math.round(OTP_TTL_MS / 1000),
    resendCooldownSeconds: Math.round(OTP_RESEND_COOLDOWN_MS / 1000),
  });
}

function tooManyCodes(res, decision) {
  if (decision.reason === 'cap') {
    return res.status(429).json({
      success: false,
      message: 'Too many verification codes requested for this email. Please try again later.',
    });
  }
  return res.status(429).json({
    success: false,
    message: `Please wait ${decision.retryAfterSeconds} seconds before requesting a new code.`,
    retryAfterSeconds: decision.retryAfterSeconds,
  });
}

const register = asyncHandler(async (req, res) => {
  const { name, email, password, role } = req.body;
  if (otpDeliveryMode() === 'unavailable') {
    // Production without email config: honest error, nothing stored.
    throw new ApiError(503, 'Email verification is not available right now. Please try again later.');
  }
  const existing = await User.findOne({ email });
  if (existing) throw new ApiError(409, 'An account with this email already exists');

  const now = new Date();
  let pending = await PendingRegistration.findOne({ email });
  if (pending) {
    const decision = resendDecision(pending, now);
    if (!decision.allowed) return tooManyCodes(res, decision);
    pending.resendCount += 1;
  } else {
    pending = new PendingRegistration({ email });
  }
  const otp = generateOtp();
  pending.name = name;
  pending.role = role;
  pending.passwordHash = await bcrypt.hash(password, 12);
  pending.otpHash = hashOtp(email, otp);
  pending.otpExpiresAt = new Date(now.getTime() + OTP_TTL_MS);
  pending.attempts = 0;
  pending.lastSentAt = now;
  pending.expiresAt = new Date(now.getTime() + PENDING_TTL_MS);
  await pending.save();

  let mode;
  try {
    mode = await deliverOtp(pending, otp);
  } catch (err) {
    // Keep the pending record so "Resend code" works; allow it immediately.
    pending.lastSentAt = new Date(Date.now() - OTP_RESEND_COOLDOWN_MS);
    await pending.save();
    console.warn('[email]', err.message);
    throw new ApiError(502, 'We could not send the verification email. Please tap "Resend code" to try again.');
  }
  return otpSentResponse(res, pending, mode);
});

const verifyRegistration = asyncHandler(async (req, res) => {
  const { email, otp } = req.body;
  const pending = await PendingRegistration.findOne({ email })
    .select('+passwordHash +otpHash');
  if (!pending) {
    throw new ApiError(400, 'This code is invalid or has expired. Please create your account again to get a new code.');
  }
  const result = evaluateOtpAttempt(pending, otp);
  if (result.status === 'expired') {
    throw new ApiError(400, 'This code has expired. Please tap "Resend code" to get a new one.');
  }
  if (result.status === 'locked') {
    // Burn the code so it cannot be guessed further; a resend issues a new one.
    pending.otpHash = hashOtp(email, generateOtp());
    pending.otpExpiresAt = new Date(0);
    await pending.save();
    throw new ApiError(429, 'Too many incorrect attempts. Please tap "Resend code" to get a new code.');
  }
  if (result.status === 'wrong') {
    pending.attempts += 1;
    await pending.save();
    throw new ApiError(400, `Incorrect code. ${result.attemptsRemaining} attempt${result.attemptsRemaining === 1 ? '' : 's'} remaining.`);
  }

  const existing = await User.findOne({ email });
  if (existing) {
    await PendingRegistration.deleteOne({ _id: pending._id });
    throw new ApiError(409, 'An account with this email already exists');
  }
  const user = new User({
    name: pending.name,
    email: pending.email,
    password: pending.passwordHash,
    role: pending.role,
    isEmailVerified: true,
  });
  user.$locals.passwordPreHashed = true;
  try {
    await user.save();
  } catch (err) {
    if (err.code === 11000) {
      await PendingRegistration.deleteOne({ _id: pending._id });
      throw new ApiError(409, 'An account with this email already exists');
    }
    throw err;
  }
  await PendingRegistration.deleteOne({ _id: pending._id });
  issueSession(res, user, req.get('user-agent'));
  await user.save();
  return res.status(201).json({ success: true, user: user.toSafeJSON() });
});

const resendRegistrationOtp = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const pending = await PendingRegistration.findOne({ email });
  if (!pending) {
    // Anti-enumeration: same outward answer whether or not a pending
    // registration exists; no code is sent for unknown emails.
    return res.json({
      success: true,
      message: 'If a registration is waiting for this email, a new verification code has been sent.',
      email,
      emailConfigured: isEmailConfigured(),
      devMode: otpDeliveryMode() === 'dev-console',
      expiresInSeconds: Math.round(OTP_TTL_MS / 1000),
      resendCooldownSeconds: Math.round(OTP_RESEND_COOLDOWN_MS / 1000),
    });
  }
  if (otpDeliveryMode() === 'unavailable') {
    throw new ApiError(503, 'Email verification is not available right now. Please try again later.');
  }
  const now = new Date();
  const decision = resendDecision(pending, now);
  if (!decision.allowed) return tooManyCodes(res, decision);

  const otp = generateOtp();
  pending.otpHash = hashOtp(email, otp);
  pending.otpExpiresAt = new Date(now.getTime() + OTP_TTL_MS);
  pending.attempts = 0;
  pending.resendCount += 1;
  pending.lastSentAt = now;
  pending.expiresAt = new Date(now.getTime() + PENDING_TTL_MS);
  await pending.save();

  let mode;
  try {
    mode = await deliverOtp(pending, otp);
  } catch (err) {
    pending.lastSentAt = new Date(Date.now() - OTP_RESEND_COOLDOWN_MS);
    await pending.save();
    console.warn('[email]', err.message);
    throw new ApiError(502, 'We could not send the verification email. Please try resending again.');
  }
  return otpSentResponse(res, pending, mode, 200);
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email })
    .select('+password +refreshSessions +failedLoginAttempts +lockUntil');
  // Generic error: do not reveal whether the email exists.
  if (!user) throw new ApiError(401, 'Invalid email or password');
  if (user.lockUntil && user.lockUntil > new Date()) {
    throw new ApiError(429, 'Too many failed attempts. Please try again later.');
  }
  const ok = await user.comparePassword(password);
  if (!ok) {
    user.failedLoginAttempts += 1;
    if (user.failedLoginAttempts >= 5) {
      user.lockUntil = new Date(Date.now() + 15 * 60 * 1000);
      user.failedLoginAttempts = 0;
    }
    await user.save();
    throw new ApiError(401, 'Invalid email or password');
  }
  if (!user.isActive) throw new ApiError(403, 'This account has been suspended');
  user.failedLoginAttempts = 0;
  user.lockUntil = undefined;
  issueSession(res, user, req.get('user-agent'));
  await user.save();
  res.json({ success: true, user: user.toSafeJSON() });
});

const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE];
  if (!token) throw new ApiError(401, 'Authentication required');
  let payload;
  try {
    payload = jwt.verify(token, env.jwtRefreshSecret, { algorithms: ['HS256'] });
  } catch {
    throw new ApiError(401, 'Session expired. Please log in again.');
  }
  const user = await User.findById(payload.sub).select('+refreshSessions');
  if (!user || !user.isActive) throw new ApiError(401, 'Authentication required');
  const session = user.refreshSessions.find(
    (s) => s.sid === payload.sid && s.tokenHash === hashToken(token) && s.expiresAt > new Date(),
  );
  if (!session) {
    // Reused/unknown refresh token: revoke everything for safety.
    user.refreshSessions = [];
    await user.save();
    clearSessionCookies(res);
    throw new ApiError(401, 'Session expired. Please log in again.');
  }
  user.refreshSessions = user.refreshSessions.filter((s) => s.sid !== payload.sid);
  issueSession(res, user, session.device);
  await user.save();
  res.json({ success: true, user: user.toSafeJSON() });
});

const logout = asyncHandler(async (req, res) => {
  if (req.user && req.sessionId) {
    req.user.refreshSessions = req.user.refreshSessions.filter((s) => s.sid !== req.sessionId);
    await req.user.save();
  }
  clearSessionCookies(res);
  res.json({ success: true, message: 'Logged out' });
});

const me = asyncHandler(async (req, res) => {
  res.json({ success: true, user: req.user.toSafeJSON() });
});

const forgotPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  if (user && user.isActive) {
    const token = crypto.randomBytes(32).toString('hex');
    user.passwordResetTokenHash = hashToken(token);
    user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();
    sendPasswordResetEmail(user, token).catch((e) => console.warn('[email]', e.message));
  }
  // Always the same response (anti-enumeration).
  res.json({ success: true, message: 'If an account exists for this email, a reset link has been sent.' });
});

const resetPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({
    passwordResetTokenHash: hashToken(req.body.token),
    passwordResetExpiresAt: { $gt: new Date() },
  }).select('+refreshSessions');
  if (!user) throw new ApiError(400, 'Reset link is invalid or has expired');
  user.password = req.body.password;
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpiresAt = undefined;
  user.passwordChangedAt = new Date();
  user.refreshSessions = []; // revoke all sessions after reset
  await user.save();
  clearSessionCookies(res);
  res.json({ success: true, message: 'Password reset. Please log in with your new password.' });
});

const verifyEmail = asyncHandler(async (req, res) => {
  const user = await User.findOne({
    emailVerifyTokenHash: hashToken(req.body.token || ''),
    emailVerifyExpiresAt: { $gt: new Date() },
  });
  if (!user) throw new ApiError(400, 'Verification link is invalid or has expired');
  user.isEmailVerified = true;
  user.emailVerifyTokenHash = undefined;
  user.emailVerifyExpiresAt = undefined;
  await user.save();
  res.json({ success: true, message: 'Email verified' });
});

module.exports = {
  register, verifyRegistration, resendRegistrationOtp,
  login, refresh, logout, me, forgotPassword, resetPassword, verifyEmail,
};
