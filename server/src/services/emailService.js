const { env } = require('../config/env');

// Email via Brevo HTTP API (this project's own BREVO_API_KEY + MAIL_FROM in
// server/.env — never reuse another project's key). Password-reset mail is
// skip-with-warning when unconfigured; registration OTP handles the
// unconfigured case explicitly in the auth controller (dev console log,
// honest error in production) and never silently skips.
function isEmailConfigured() {
  return Boolean(env.brevoApiKey && env.mailFrom);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

async function sendEmail({ to, subject, html }) {
  if (!isEmailConfigured()) {
    console.warn(`[email] Skipped "${subject}" to ${to}: BREVO_API_KEY/MAIL_FROM not configured`);
    return { skipped: true };
  }
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': env.brevoApiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sender: { email: env.mailFrom, name: 'Career Platform' },
      to: [{ email: to }],
      subject,
      htmlContent: html,
    }),
  });
  if (!res.ok) throw new Error(`Email provider returned ${res.status}`);
  return { sent: true };
}

async function sendRegistrationOtpEmail({ name, email }, otp) {
  return sendEmail({
    to: email,
    subject: `${otp} is your Career Platform verification code`,
    html: `<p>Hello ${escapeHtml(name)},</p>`
      + `<p>Your verification code is:</p>`
      + `<p style="font-size:28px;font-weight:bold;letter-spacing:4px">${otp}</p>`
      + `<p>Enter this code to finish creating your account. It is valid for 10 minutes.</p>`
      + `<p>If you did not request this, ignore this email — no account will be created.</p>`,
  });
}

async function sendPasswordResetEmail(user, token) {
  const link = `${env.clientUrls[0]}/reset-password/${token}`;
  return sendEmail({
    to: user.email,
    subject: 'Reset your Career Platform password',
    html: `<p>Hello ${escapeHtml(user.name)},</p><p>Reset your password using this link (valid 30 minutes):</p><p><a href="${link}">${link}</a></p><p>If you did not request this, ignore this email.</p>`,
  });
}

async function sendVerificationEmail(user, token) {
  const link = `${env.clientUrls[0]}/verify-email/${token}`;
  return sendEmail({
    to: user.email,
    subject: 'Verify your Career Platform email',
    html: `<p>Hello ${escapeHtml(user.name)},</p><p>Verify your email using this link (valid 24 hours):</p><p><a href="${link}">${link}</a></p>`,
  });
}

module.exports = {
  sendEmail,
  isEmailConfigured,
  sendRegistrationOtpEmail,
  sendPasswordResetEmail,
  sendVerificationEmail,
};
