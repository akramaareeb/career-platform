process.env.NODE_ENV = 'development'; // dev mode: OTP is printed to server console
process.env.BREVO_API_KEY = '';
process.env.MAIL_FROM = '';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-at-least-32-characters-long';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-at-least-32-characters-long';
process.env.CLIENT_URLS = 'http://localhost:5173';

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const mongoose = require('mongoose');
const request = require('supertest');

let mongo;
let app;
let agent;
let csrf;

before(async () => {
  const { MongoMemoryServer } = require('mongodb-memory-server');
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = require('../app');
  agent = request.agent(app);
});

after(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

function csrfFrom(res) {
  const cookies = res.headers['set-cookie'] || [];
  const found = cookies.find((c) => c.startsWith('cp_csrf='));
  return found ? decodeURIComponent(found.split(';')[0].split('=')[1]) : csrf;
}

test('health endpoint', async () => {
  const res = await request(app).get('/api/v1/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'ok');
});

// Capture the dev-console OTP line instead of sending real email.
let lastDevOtp = null;
const originalLog = console.log;
console.log = (...args) => {
  const line = args.join(' ');
  const match = line.match(/Registration OTP for \S+: (\d{6})/);
  if (match) lastDevOtp = match[1];
  originalLog(...args);
};

test('register sends OTP first; account exists only after correct code', async () => {
  const bad = await request(app).post('/api/v1/auth/register')
    .send({ name: 'Bad Actor', email: 'bad@example.com', password: 'Password1', role: 'ADMIN' });
  assert.equal(bad.status, 400);

  const sent = await agent.post('/api/v1/auth/register')
    .send({ name: 'Test Fresher', email: 'fresher@example.com', password: 'Password1' });
  assert.equal(sent.status, 202);
  assert.equal(sent.body.devMode, true);
  assert.equal(sent.body.user, undefined); // no account/session yet
  assert.equal(JSON.stringify(sent.body).includes(lastDevOtp), false); // OTP never in response
  assert.ok(lastDevOtp);

  // No session before verification, and login does not work yet.
  const meBefore = await agent.get('/api/v1/auth/me');
  assert.equal(meBefore.status, 401);
  const loginBefore = await request(app).post('/api/v1/auth/login')
    .send({ email: 'fresher@example.com', password: 'Password1' });
  assert.equal(loginBefore.status, 401);

  const wrongOtp = lastDevOtp === '000000' ? '111111' : '000000';
  const wrong = await agent.post('/api/v1/auth/register/verify')
    .send({ email: 'fresher@example.com', otp: wrongOtp });
  assert.equal(wrong.status, 400);
  assert.match(wrong.body.message, /Incorrect code/);

  // Resend is blocked during the cooldown.
  const resend = await agent.post('/api/v1/auth/register/resend')
    .send({ email: 'fresher@example.com' });
  assert.equal(resend.status, 429);
  assert.ok(resend.body.retryAfterSeconds > 0);

  const res = await agent.post('/api/v1/auth/register/verify')
    .send({ email: 'fresher@example.com', otp: lastDevOtp });
  assert.equal(res.status, 201);
  assert.equal(res.body.user.role, 'USER');
  assert.equal(res.body.user.isEmailVerified, true);
  assert.equal(res.body.user.password, undefined);
  const cookies = (res.headers['set-cookie'] || []).join(' ');
  assert.match(cookies, /cp_access=[^;]+;[^]*HttpOnly/i);
  csrf = csrfFrom(res);
  assert.ok(csrf);

  // The pending record is gone: the same code cannot be reused.
  const reuse = await request(app).post('/api/v1/auth/register/verify')
    .send({ email: 'fresher@example.com', otp: lastDevOtp });
  assert.equal(reuse.status, 400);
});

test('duplicate email rejected, weak password rejected', async () => {
  const dup = await request(app).post('/api/v1/auth/register')
    .send({ name: 'Copy', email: 'fresher@example.com', password: 'Password1' });
  assert.equal(dup.status, 409);
  const weak = await request(app).post('/api/v1/auth/register')
    .send({ name: 'Weak', email: 'weak@example.com', password: 'abc' });
  assert.equal(weak.status, 400);
});

test('me requires auth; onboarding saves profile with CSRF, rejects without', async () => {
  const anon = await request(app).get('/api/v1/auth/me');
  assert.equal(anon.status, 401);

  const noCsrf = await agent.post('/api/v1/profile/onboarding')
    .send({ education: 'BCA', skills: ['React'] });
  assert.equal(noCsrf.status, 403);

  const res = await agent.post('/api/v1/profile/onboarding')
    .set('x-csrf-token', csrf)
    .send({
      education: 'BCA, SRTM University', graduationYear: 2023,
      skills: ['React', 'Node.js'], preferredRole: 'Full Stack Developer',
      preferredLocation: 'Hyderabad', workMode: 'hybrid',
      projects: [{ title: 'FindIt', techStack: ['React', 'MongoDB'] }],
    });
  assert.equal(res.status, 200);
  assert.equal(res.body.user.profile.onboardingCompleted, true);
  assert.deepEqual(res.body.user.profile.skills, ['React', 'Node.js']);
});

test('login wrong password generic error; logout revokes session immediately', async () => {
  const wrong = await request(app).post('/api/v1/auth/login')
    .send({ email: 'fresher@example.com', password: 'WrongPass1' });
  assert.equal(wrong.status, 401);

  const out = await agent.post('/api/v1/auth/logout').set('x-csrf-token', csrf);
  assert.equal(out.status, 200);
  const meAfter = await agent.get('/api/v1/auth/me');
  assert.equal(meAfter.status, 401);
});

test('login with correct password works after logout and sets session cookies', async () => {
  const agent2 = request.agent(app);
  const res = await agent2.post('/api/v1/auth/login')
    .set('Origin', 'http://localhost:5173')
    .send({ email: 'fresher@example.com', password: 'Password1' });
  assert.equal(res.status, 200);
  assert.equal(res.body.user.email, 'fresher@example.com');
  const cookies = (res.headers['set-cookie'] || []).join(' ');
  assert.match(cookies, /cp_access=[^;]+;[^]*HttpOnly/i);
  assert.match(cookies, /cp_refresh=[^;]+;[^]*HttpOnly/i);
  const me = await agent2.get('/api/v1/auth/me');
  assert.equal(me.status, 200);
  assert.equal(me.body.user.email, 'fresher@example.com');
});

test('login from 127.0.0.1 dev origin is not blocked by CORS', async () => {
  // Regression: opening the site via 127.0.0.1:5173 sent that Origin and
  // login failed with 403 "Not allowed by CORS" in development.
  const res = await request(app).post('/api/v1/auth/login')
    .set('Origin', 'http://127.0.0.1:5173')
    .send({ email: 'fresher@example.com', password: 'Password1' });
  assert.equal(res.status, 200);
  assert.equal(res.body.user.email, 'fresher@example.com');
});

test('forgot password is anti-enumeration', async () => {
  const known = await request(app).post('/api/v1/auth/forgot-password')
    .send({ email: 'fresher@example.com' });
  const unknown = await request(app).post('/api/v1/auth/forgot-password')
    .send({ email: 'nobody@example.com' });
  assert.equal(known.status, 200);
  assert.equal(unknown.status, 200);
  assert.equal(known.body.message, unknown.body.message);
});
