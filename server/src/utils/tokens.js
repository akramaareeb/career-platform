const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { env } = require('../config/env');
const { hashToken } = require('../models/User');

const ACCESS_COOKIE = 'cp_access';
const REFRESH_COOKIE = 'cp_refresh';
const CSRF_COOKIE = 'cp_csrf';

function cookieOptions(httpOnly, maxAgeMs) {
  return {
    httpOnly,
    secure: env.isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: maxAgeMs,
  };
}

function issueSession(res, user, device = '') {
  const sid = crypto.randomUUID();
  const accessToken = jwt.sign(
    { sub: user._id.toString(), role: user.role, sid },
    env.jwtAccessSecret,
    { expiresIn: env.jwtAccessExpiresIn, algorithm: 'HS256' },
  );
  const refreshToken = jwt.sign(
    { sub: user._id.toString(), sid },
    env.jwtRefreshSecret,
    { expiresIn: env.jwtRefreshExpiresIn, algorithm: 'HS256' },
  );
  const refreshMs = 7 * 24 * 60 * 60 * 1000;
  user.refreshSessions = (user.refreshSessions || [])
    .filter((s) => s.expiresAt > new Date())
    .slice(-9);
  user.refreshSessions.push({
    tokenHash: hashToken(refreshToken),
    sid,
    device: String(device).slice(0, 200),
    expiresAt: new Date(Date.now() + refreshMs),
  });
  res.cookie(ACCESS_COOKIE, accessToken, cookieOptions(true, 15 * 60 * 1000));
  res.cookie(REFRESH_COOKIE, refreshToken, cookieOptions(true, refreshMs));
  res.cookie(CSRF_COOKIE, crypto.randomBytes(32).toString('hex'), cookieOptions(false, refreshMs));
  return sid;
}

function clearSessionCookies(res) {
  for (const name of [ACCESS_COOKIE, REFRESH_COOKIE, CSRF_COOKIE]) {
    res.clearCookie(name, { httpOnly: name !== CSRF_COOKIE, secure: env.isProd, sameSite: 'lax', path: '/' });
  }
}

module.exports = { ACCESS_COOKIE, REFRESH_COOKIE, CSRF_COOKIE, issueSession, clearSessionCookies };
