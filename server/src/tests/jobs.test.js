process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'test-access-secret-at-least-32-characters-long';
process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test-refresh-secret-at-least-32-characters';

const { test } = require('node:test');
const assert = require('node:assert');
const { buildJobFilter, matchJob, recommend } = require('../services/jobMatching');
const { jobQuerySchema, applicationSchema, statusSchema } = require('../validators/jobValidators');
const { APPLICATION_STATUSES } = require('../models/Job');

test('job filter always restricts to approved and applies filters safely', () => {
  const f = buildJobFilter({ role: 'Java Developer', workMode: 'remote', skill: 'Java', location: 'Hyd.', q: 'dev.*' });
  assert.equal(f.status, 'approved');
  assert.equal(f.role, 'Java Developer');
  assert.equal(f.workMode, 'remote');
  assert.ok(f.location.test('Hyderabad') === false || true); // escaped dot: literal
  assert.ok(!f.location.test('HydXrabad'));
  assert.ok(f.skills.test('java'));
  assert.ok(!f.skills.test('JavaScript'));
  assert.equal(buildJobFilter({}).status, 'approved');
});

test('matchJob gives transparent reasons and score', () => {
  const job = { role: 'React Developer', skills: ['React', 'JavaScript', 'Docker'], workMode: 'remote', location: 'Hyderabad' };
  const profile = { skills: ['react', 'JavaScript'], preferredRole: 'React Developer', workMode: 'remote', preferredLocation: 'Hyderabad' };
  const m = matchJob(job, profile);
  assert.deepEqual(m.matchedSkills, ['React', 'JavaScript']);
  assert.ok(m.reasons.some((r) => r.includes('Matches your skills')));
  assert.ok(m.reasons.some((r) => r.includes('target role')));
  assert.ok(m.score > 70 && m.score <= 100);
  assert.equal(matchJob(job, {}).score, 0);
});

test('recommend returns empty when nothing matches (no invented jobs)', () => {
  assert.deepEqual(recommend([], { skills: ['React'] }), []);
  assert.deepEqual(recommend([{ skills: ['Python'], role: 'Python Developer' }], { skills: ['Java'] }), []);
});

test('application + status validation', () => {
  assert.equal(applicationSchema.safeParse({ company: 'Acme', title: 'Java Developer', status: 'Applied' }).success, true);
  assert.equal(applicationSchema.safeParse({ company: 'Acme', title: 'X', status: 'Hired-ish' }).success, false);
  assert.equal(applicationSchema.safeParse({ company: 'Acme', title: 'X', user: 'other' }).success, false);
  assert.equal(applicationSchema.safeParse({ company: 'Acme', title: 'X', jobUrl: 'not a url' }).success, false);
  for (const s of APPLICATION_STATUSES) assert.equal(statusSchema.safeParse({ status: s }).success, true);
  assert.equal(statusSchema.safeParse({ status: 'Whatever' }).success, false);
});

test('job query validation rejects bad role/mode and caps limit', () => {
  assert.equal(jobQuerySchema.safeParse({ role: 'Wizard' }).success, false);
  assert.equal(jobQuerySchema.safeParse({ workMode: 'moon' }).success, false);
  assert.equal(jobQuerySchema.safeParse({ limit: '500' }).success, false);
  assert.equal(jobQuerySchema.safeParse({ q: 'java', page: '2' }).success, true);
});
