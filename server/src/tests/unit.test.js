process.env.JWT_ACCESS_SECRET = 'test-access-secret-at-least-32-characters-long';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-at-least-32-characters-long';

const { test } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const app = require('../app');
const { registerSchema, profileSchema } = require('../validators/authValidators');
const { hashToken } = require('../models/User');

test('health endpoint works without DB', async () => {
  const res = await request(app).get('/api/v1/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'ok');
});

test('register schema rejects ADMIN self-registration and weak passwords', () => {
  assert.equal(registerSchema.safeParse({
    name: 'X Y', email: 'x@example.com', password: 'Password1', role: 'ADMIN',
  }).success, false);
  assert.equal(registerSchema.safeParse({
    name: 'X Y', email: 'x@example.com', password: 'abc',
  }).success, false);
  assert.equal(registerSchema.safeParse({
    name: 'X Y', email: 'x@example.com', password: 'Password1',
  }).success, true);
});

test('profile schema accepts onboarding payload, rejects unknown fields', () => {
  assert.equal(profileSchema.safeParse({
    education: 'BCA', graduationYear: 2023, skills: ['React'],
    preferredRole: 'Full Stack Developer', workMode: 'hybrid',
  }).success, true);
  assert.equal(profileSchema.safeParse({ isAdmin: true }).success, false);
});


test('profile schema partial edit keeps omitted fields omitted (no wipe)', () => {
  // Regression: defaults ''/[] in the schema wiped education/projects/role
  // when only skills were edited; saveProfile merges over stored profile.
  const parsed = profileSchema.parse({ skills: ['Java'] });
  assert.deepEqual(Object.keys(parsed), ['skills']);
});

test('token hashing is deterministic sha256 hex', () => {
  assert.match(hashToken('abc'), /^[a-f0-9]{64}$/);
  assert.equal(hashToken('abc'), hashToken('abc'));
});

test('unknown API route returns 404 JSON', async () => {
  const res = await request(app).get('/api/v1/nope');
  assert.equal(res.status, 404);
  assert.equal(res.body.success, false);
});
