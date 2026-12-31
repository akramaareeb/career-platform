process.env.BREVO_API_KEY = '';
process.env.MAIL_FROM = '';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-at-least-32-characters-long';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-at-least-32-characters-long';

const { test } = require('node:test');
const assert = require('node:assert');
const {
  OTP_TTL_MS, OTP_MAX_ATTEMPTS, OTP_RESEND_COOLDOWN_MS, OTP_MAX_RESENDS,
  generateOtp, hashOtp, otpMatches, evaluateOtpAttempt, resendDecision,
} = require('../services/otpService');
const { verifyOtpSchema, resendOtpSchema } = require('../validators/authValidators');
const PendingRegistration = require('../models/PendingRegistration');
const { isEmailConfigured } = require('../services/emailService');

const PEPPER = 'unit-test-pepper';
const NOW = new Date('2026-12-30T12:00:00Z');

function pending(overrides = {}) {
  return {
    email: 'fresher@example.com',
    otpHash: hashOtp('fresher@example.com', '123456', PEPPER),
    otpExpiresAt: new Date(NOW.getTime() + OTP_TTL_MS),
    attempts: 0,
    resendCount: 0,
    lastSentAt: NOW,
    ...overrides,
  };
}

test('generateOtp always returns a 6-digit string', () => {
  for (let i = 0; i < 200; i += 1) assert.match(generateOtp(), /^\d{6}$/);
});

test('otp hash is not the code, is email-bound and pepper-bound', () => {
  const hash = hashOtp('fresher@example.com', '123456', PEPPER);
  assert.notEqual(hash, '123456');
  assert.match(hash, /^[a-f0-9]{64}$/);
  assert.equal(otpMatches('fresher@example.com', '123456', hash, PEPPER), true);
  assert.equal(otpMatches('other@example.com', '123456', hash, PEPPER), false);
  assert.equal(otpMatches('fresher@example.com', '123457', hash, PEPPER), false);
  assert.equal(otpMatches('fresher@example.com', '123456', hash, 'wrong-pepper'), false);
  assert.equal(otpMatches('fresher@example.com', '123456', '', PEPPER), false);
});

test('correct code before expiry is ok', () => {
  const result = evaluateOtpAttempt(pending(), '123456', NOW, PEPPER);
  assert.equal(result.status, 'ok');
});

test('wrong code counts down remaining attempts, then locks', () => {
  let result = evaluateOtpAttempt(pending({ attempts: 0 }), '000000', NOW, PEPPER);
  assert.equal(result.status, 'wrong');
  assert.equal(result.attemptsRemaining, OTP_MAX_ATTEMPTS - 1);

  result = evaluateOtpAttempt(pending({ attempts: OTP_MAX_ATTEMPTS - 1 }), '000000', NOW, PEPPER);
  assert.equal(result.status, 'locked');
  assert.equal(result.attemptsRemaining, 0);

  // Even the correct code is refused once attempts are exhausted.
  result = evaluateOtpAttempt(pending({ attempts: OTP_MAX_ATTEMPTS }), '123456', NOW, PEPPER);
  assert.equal(result.status, 'locked');
});

test('expired code is rejected even if correct', () => {
  const expired = pending({ otpExpiresAt: new Date(NOW.getTime() - 1000) });
  assert.equal(evaluateOtpAttempt(expired, '123456', NOW, PEPPER).status, 'expired');
  assert.equal(evaluateOtpAttempt(null, '123456', NOW, PEPPER).status, 'expired');
});

test('resend cooldown and resend cap are enforced', () => {
  const justSent = resendDecision(pending(), new Date(NOW.getTime() + 5000));
  assert.equal(justSent.allowed, false);
  assert.equal(justSent.reason, 'cooldown');
  assert.equal(justSent.retryAfterSeconds, Math.ceil((OTP_RESEND_COOLDOWN_MS - 5000) / 1000));

  const afterCooldown = resendDecision(pending(), new Date(NOW.getTime() + OTP_RESEND_COOLDOWN_MS));
  assert.equal(afterCooldown.allowed, true);

  const capped = resendDecision(
    pending({ resendCount: OTP_MAX_RESENDS }),
    new Date(NOW.getTime() + OTP_RESEND_COOLDOWN_MS * 10),
  );
  assert.equal(capped.allowed, false);
  assert.equal(capped.reason, 'cap');

  assert.equal(resendDecision(null, NOW).allowed, true);
});

test('verify/resend validators accept only a 6-digit code and strict fields', () => {
  assert.equal(verifyOtpSchema.safeParse({ email: 'a@example.com', otp: '123456' }).success, true);
  assert.equal(verifyOtpSchema.safeParse({ email: 'a@example.com', otp: '12345' }).success, false);
  assert.equal(verifyOtpSchema.safeParse({ email: 'a@example.com', otp: 'abcdef' }).success, false);
  assert.equal(verifyOtpSchema.safeParse({ email: 'a@example.com', otp: '123456', role: 'ADMIN' }).success, false);
  assert.equal(resendOtpSchema.safeParse({ email: 'a@example.com' }).success, true);
  assert.equal(resendOtpSchema.safeParse({ email: 'not-an-email' }).success, false);
});

test('pending registration can never hold an ADMIN role', async () => {
  const doc = new PendingRegistration({
    name: 'Bad Actor',
    email: 'bad@example.com',
    passwordHash: '$2a$12$hashedhashedhashedhashedhashedhashedhashedhashedha',
    role: 'ADMIN',
    otpHash: hashOtp('bad@example.com', '123456', PEPPER),
    otpExpiresAt: new Date(NOW.getTime() + OTP_TTL_MS),
    expiresAt: new Date(NOW.getTime() + 60 * 60 * 1000),
  });
  await assert.rejects(doc.validate(), /ADMIN/);

  const employer = new PendingRegistration({
    name: 'Hiring Manager',
    email: 'hr@example.com',
    passwordHash: '$2a$12$hashedhashedhashedhashedhashedhashedhashedhashedha',
    role: 'EMPLOYER',
    otpHash: hashOtp('hr@example.com', '123456', PEPPER),
    otpExpiresAt: new Date(NOW.getTime() + OTP_TTL_MS),
    expiresAt: new Date(NOW.getTime() + 60 * 60 * 1000),
  });
  await employer.validate();
  assert.equal(employer.attempts, 0);
  assert.equal(employer.resendCount, 0);
});

test('email is reported unconfigured without Brevo env (no fake sending)', () => {
  assert.equal(isEmailConfigured(), false);
});
