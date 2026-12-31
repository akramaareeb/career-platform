const crypto = require('crypto');
const { env } = require('../config/env');

// Registration email-OTP rules (same pattern as FindIt/carpool).
const OTP_TTL_MS = 10 * 60 * 1000; // code valid for 10 minutes
const OTP_MAX_ATTEMPTS = 5; // wrong guesses allowed per code
const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // wait between code sends
const OTP_MAX_RESENDS = 5; // resends per pending registration (plus the first send)
const PENDING_TTL_MS = 60 * 60 * 1000; // pending record auto-deleted after 1 hour

function generateOtp() {
  // Cryptographically random 6-digit code, leading zeros kept.
  return String(crypto.randomInt(0, 1000000)).padStart(6, '0');
}

// Store only an HMAC of the code, bound to the email and a server secret,
// so a leaked pending record cannot be brute-forced offline.
function hashOtp(email, otp, pepper = env.jwtAccessSecret) {
  return crypto.createHmac('sha256', pepper)
    .update(`${String(email).toLowerCase()}:${otp}`)
    .digest('hex');
}

function otpMatches(email, otp, expectedHash, pepper = env.jwtAccessSecret) {
  if (!expectedHash) return false;
  const actual = Buffer.from(hashOtp(email, otp, pepper));
  const expected = Buffer.from(String(expectedHash));
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

/**
 * Decide the result of one OTP guess against a pending registration.
 * Pure function (no DB) so the rules are unit-testable.
 * Returns { status: 'ok'|'wrong'|'expired'|'locked', attemptsRemaining }.
 */
function evaluateOtpAttempt(pending, candidateOtp, now = new Date(), pepper) {
  if (!pending || !pending.otpHash) return { status: 'expired', attemptsRemaining: 0 };
  if (pending.attempts >= OTP_MAX_ATTEMPTS) return { status: 'locked', attemptsRemaining: 0 };
  if (!pending.otpExpiresAt || pending.otpExpiresAt <= now) {
    return { status: 'expired', attemptsRemaining: 0 };
  }
  if (otpMatches(pending.email, candidateOtp, pending.otpHash, pepper)) {
    return { status: 'ok', attemptsRemaining: OTP_MAX_ATTEMPTS - pending.attempts };
  }
  const attemptsRemaining = Math.max(0, OTP_MAX_ATTEMPTS - pending.attempts - 1);
  return { status: attemptsRemaining === 0 ? 'locked' : 'wrong', attemptsRemaining };
}

/**
 * Decide whether a new code may be sent for a pending registration.
 * Returns { allowed, retryAfterSeconds, reason: 'cooldown'|'cap'|null }.
 */
function resendDecision(pending, now = new Date()) {
  if (!pending) return { allowed: true, retryAfterSeconds: 0, reason: null };
  if ((pending.resendCount || 0) >= OTP_MAX_RESENDS) {
    return { allowed: false, retryAfterSeconds: 0, reason: 'cap' };
  }
  const elapsed = now.getTime() - new Date(pending.lastSentAt).getTime();
  if (elapsed < OTP_RESEND_COOLDOWN_MS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsed) / 1000),
      reason: 'cooldown',
    };
  }
  return { allowed: true, retryAfterSeconds: 0, reason: null };
}

module.exports = {
  OTP_TTL_MS,
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_MS,
  OTP_MAX_RESENDS,
  PENDING_TTL_MS,
  generateOtp,
  hashOtp,
  otpMatches,
  evaluateOtpAttempt,
  resendDecision,
};
