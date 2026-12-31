// Must be set before requiring config/env (via models/services).
process.env.JWT_ACCESS_SECRET = 'test-access-secret-at-least-32-chars-long';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-at-least-32-chars!!';
process.env.ADMIN_EMAILS = 'boss@example.com';
process.env.GEMINI_API_KEY = '';
process.env.GROQ_API_KEY = '';
process.env.AI_API_KEY = '';

const { test } = require('node:test');
const assert = require('node:assert');
const {
  INTERVIEW_QUESTIONS, INTERVIEW_TOPICS, questionsForTopic, questionById,
} = require('../services/interviewBank');
const { ASSESSMENTS, ASSESSMENT_SKILLS, canonicalSkill } = require('../services/assessmentBank');
const {
  scoreMockAnswer, computeReadiness, mentorGuidance,
  generateChallengeTasks, computeStreak, challengeSummary, challengeDayFor,
  scoreAssessment,
} = require('../services/platformLogic');
const { buildJobFilter } = require('../services/jobMatching');
const { isAiConfigured, mentorChat } = require('../services/aiService');
const User = require('../models/User');
const { isAdminUser, CAREER_ROLES } = require('../models/User');
const v = require('../validators/platformValidators');

test('interview bank: 6 topics, at least 8 real questions each, unique ids', () => {
  assert.deepEqual([...INTERVIEW_TOPICS].sort(),
    ['HR', 'Java', 'JavaScript', 'Node.js', 'React', 'SQL']);
  assert.ok(INTERVIEW_QUESTIONS.length >= 48);
  const ids = new Set();
  for (const topic of INTERVIEW_TOPICS) {
    assert.ok(questionsForTopic(topic).length >= 8, topic);
  }
  for (const item of INTERVIEW_QUESTIONS) {
    assert.ok(!ids.has(item.id), `duplicate id ${item.id}`);
    ids.add(item.id);
    assert.ok(item.question.length > 10, item.id);
    assert.ok(item.answer.length > 80, item.id);
    assert.ok(['easy', 'medium', 'hard'].includes(item.difficulty), item.id);
    assert.ok(Array.isArray(item.keyPoints) && item.keyPoints.length >= 3, item.id);
    assert.equal(questionById(item.id), item);
  }
  assert.equal(questionById('nope'), null);
});

test('assessment bank: 4 skills, at least 10 MCQs each, valid answers server-side', () => {
  assert.deepEqual([...ASSESSMENT_SKILLS].sort(), ['Java', 'JavaScript', 'React', 'SQL']);
  for (const skill of ASSESSMENT_SKILLS) {
    const questions = ASSESSMENTS[skill];
    assert.ok(questions.length >= 10, skill);
    const ids = new Set(questions.map((item) => item.id));
    assert.equal(ids.size, questions.length, skill);
    for (const item of questions) {
      assert.equal(item.options.length, 4, item.id);
      assert.ok(item.correctIndex >= 0 && item.correctIndex < 4, item.id);
      assert.ok(item.topic && item.explanation.length > 10, item.id);
    }
  }
  assert.equal(canonicalSkill('javascript'), 'JavaScript');
  assert.equal(canonicalSkill('SQL'), 'SQL');
  assert.equal(canonicalSkill('python'), null);
});

test('mock feedback: empty answer scores 0 with honest label', () => {
  const question = questionById('java-3');
  const feedback = scoreMockAnswer(question, '');
  assert.equal(feedback.score, 0);
  assert.equal(feedback.covered.length, 0);
  assert.deepEqual(feedback.missing, question.keyPoints);
  assert.equal(feedback.label, 'Practice feedback (rule-based, not AI)');
  assert.ok(feedback.lengthNote.length > 0);
});

test('mock feedback: covering key points in a full answer scores high', () => {
  const question = questionById('java-3');
  const answer = 'The == operator compares references for objects, so it checks whether '
    + 'two variables point to the same object in memory. The equals method compares content, '
    + 'for example String compares character by character. If you override equals you must '
    + 'also override hashCode so equal objects have the same hash code, otherwise HashMap '
    + 'and HashSet will misbehave. That is the equals and hashCode contract.';
  const feedback = scoreMockAnswer(question, answer);
  assert.ok(feedback.score >= 80, `score ${feedback.score}`);
  assert.equal(feedback.missing.length, 0);
  assert.equal(feedback.covered.length, question.keyPoints.length);
});

test('mock feedback: keyword stuffing in a tiny answer is scaled down', () => {
  const question = questionById('java-3');
  const stuffed = scoreMockAnswer(question, 'references content hashCode equals');
  const full = scoreMockAnswer(question, question.answer);
  assert.ok(stuffed.score < full.score, `${stuffed.score} < ${full.score}`);
  assert.ok(stuffed.lengthNote.includes('Short answer'));
});

test('readiness: empty inputs score 0, full inputs score 100, max sums to 100', () => {
  const empty = computeReadiness({});
  assert.equal(empty.score, 0);
  assert.equal(empty.breakdown.reduce((sum, b) => sum + b.max, 0), 100);
  assert.equal(empty.breakdown.length, 6);

  const full = computeReadiness({
    profile: {
      education: 'B.Tech IT', graduationYear: 2026,
      skills: ['Java', 'SQL', 'HTML', 'CSS', 'Git'],
      projects: [{ title: 'A' }, { title: 'B' }],
      preferredRole: 'Java Developer', preferredLocation: 'Hyderabad',
      workMode: 'hybrid', experience: 'Fresher',
    },
    bestAts: 100, roadmapPercent: 100, roadmapRole: 'Java Developer',
    practiced: 48, totalQuestions: 48, applications: 9,
    bestAssessmentPercent: 100, challengePercent: 100,
  });
  assert.equal(full.score, 100);
  for (const item of full.breakdown) assert.equal(item.score, item.max, item.label);
});

test('readiness: partial credit and caps are transparent', () => {
  const partial = computeReadiness({
    profile: { skills: ['Java'] },
    bestAts: 80, roadmapPercent: 50, roadmapRole: 'Java Developer',
    practiced: 24, totalQuestions: 48, applications: 2,
    bestAssessmentPercent: 60, challengePercent: null,
  });
  const byLabel = Object.fromEntries(partial.breakdown.map((b) => [b.label, b]));
  assert.equal(byLabel['Resume ATS score'].score, 20); // 80% of 25
  assert.equal(byLabel['Roadmap progress'].score, 10); // 50% of 20
  assert.equal(byLabel['Interview practice'].score, 7.5); // half of 15
  assert.equal(byLabel.Applications.score, 4); // 2 per application
  assert.equal(byLabel['Assessments & 30-day challenge'].score, 3); // 60% of 5 + 0
  assert.ok(partial.score > 0 && partial.score < 100);

  const capped = computeReadiness({ bestAts: 250, applications: 100 });
  const cappedByLabel = Object.fromEntries(capped.breakdown.map((b) => [b.label, b]));
  assert.equal(cappedByLabel['Resume ATS score'].score, 25);
  assert.equal(cappedByLabel.Applications.score, 10);
});

test('mentor guidance targets weakest areas first', () => {
  const readiness = computeReadiness({ bestAts: 100, roadmapPercent: 100 });
  const guidance = mentorGuidance(readiness);
  assert.ok(guidance.length >= 1 && guidance.length <= 4);
  for (const item of guidance) {
    assert.ok(item.title && item.text && item.to.startsWith('/'));
  }
  // Resume and roadmap are full, so they must not be suggested.
  assert.ok(!guidance.some((g) => g.to === '/resume'));
  assert.ok(!guidance.some((g) => g.to === '/roadmap'));

  const perfect = mentorGuidance(computeReadiness({
    profile: {
      education: 'B.Tech', graduationYear: 2026,
      skills: ['a', 'b', 'c', 'd', 'e'], projects: [{}, {}],
      preferredRole: 'Java Developer', preferredLocation: 'Pune', workMode: 'any',
      certifications: ['x'],
    },
    bestAts: 100, roadmapPercent: 100, practiced: 10, totalQuestions: 10,
    applications: 5, bestAssessmentPercent: 100, challengePercent: 100,
  }));
  assert.equal(perfect.length, 1);
  assert.ok(perfect[0].title.includes('job-ready'));
});

test('challenge generation: exactly 30 ordered tasks for every career role', () => {
  for (const role of CAREER_ROLES) {
    const tasks = generateChallengeTasks(role);
    assert.equal(tasks.length, 30, role);
    assert.deepEqual(tasks.map((t) => t.day),
      Array.from({ length: 30 }, (_, i) => i + 1), role);
    assert.ok(tasks.every((t) => t.title.length > 5 && t.detail.length > 10 && t.done === false), role);
    assert.ok(tasks.some((t) => t.title.startsWith('Learn:')), role);
    assert.ok(tasks.some((t) => t.title.startsWith('Build:')), role);
    assert.ok(tasks.some((t) => t.title.startsWith('Interview prep:')), role);
    assert.ok(tasks.some((t) => t.title.startsWith('Apply:')), role);
  }
  assert.equal(generateChallengeTasks('Wizard'), null);
});

test('challenge streak: consecutive completed days ending at highest done day', () => {
  const tasks = (doneDays) => Array.from({ length: 30 }, (_, i) => ({
    day: i + 1, title: 't', detail: 'd', done: doneDays.includes(i + 1),
  }));
  assert.equal(computeStreak(tasks([])), 0);
  assert.equal(computeStreak(tasks([1, 2, 3])), 3);
  assert.equal(computeStreak(tasks([1, 2, 3, 5])), 1); // gap at day 4
  assert.equal(computeStreak(tasks([3, 4, 5, 6])), 4);
  assert.equal(computeStreak(tasks([30])), 1);

  const summary = challengeSummary({
    role: 'Java Developer', startedAt: new Date(), tasks: tasks([1, 2, 3]),
  });
  assert.equal(summary.completed, 3);
  assert.equal(summary.streak, 3);
  assert.equal(summary.percent, 10);
  assert.equal(challengeSummary(null), null);

  const start = new Date('2026-01-01T00:00:00Z');
  assert.equal(challengeDayFor(start, new Date('2026-01-01T12:00:00Z')), 1);
  assert.equal(challengeDayFor(start, new Date('2026-01-10T12:00:00Z')), 10);
  assert.equal(challengeDayFor(start, new Date('2026-03-01T00:00:00Z')), 30); // clamped
});

test('assessment scoring: all correct, all wrong, weak topics', () => {
  const questions = ASSESSMENTS.Java;
  const allRight = scoreAssessment('Java', questions.map((item) => item.correctIndex));
  assert.equal(allRight.score, questions.length);
  assert.equal(allRight.percent, 100);
  assert.deepEqual(allRight.weakTopics, []);
  assert.ok(allRight.results.every((r) => r.correct && r.explanation));

  const allWrong = scoreAssessment('Java',
    questions.map((item) => (item.correctIndex + 1) % item.options.length));
  assert.equal(allWrong.score, 0);
  assert.equal(allWrong.percent, 0);
  assert.ok(allWrong.weakTopics.length >= 2);
  assert.ok(allWrong.results.every((r) => !r.correct));
});

test('admin detection: ADMIN role or ADMIN_EMAILS, exposed in toSafeJSON', () => {
  assert.equal(isAdminUser({ role: 'ADMIN', email: 'a@b.com' }), true);
  assert.equal(isAdminUser({ role: 'USER', email: 'boss@example.com' }), true);
  assert.equal(isAdminUser({ role: 'USER', email: 'Boss@Example.com' }), true);
  assert.equal(isAdminUser({ role: 'USER', email: 'a@b.com' }), false);
  assert.equal(isAdminUser({ role: 'EMPLOYER', email: 'a@b.com' }), false);
  assert.equal(isAdminUser(null), false);

  const user = new User({ name: 'Boss', email: 'boss@example.com', password: 'x' });
  assert.equal(user.toSafeJSON().isAdmin, true);
  const plain = new User({ name: 'Plain', email: 'plain@example.com', password: 'x' });
  assert.equal(plain.toSafeJSON().isAdmin, false);
});

test('public job filter hides inactive jobs', () => {
  const filter = buildJobFilter({});
  assert.equal(filter.status, 'approved');
  assert.deepEqual(filter.isActive, { $ne: false });
});

test('AI mentor is honestly not configured without provider keys', async () => {
  assert.equal(isAiConfigured(), false);
  assert.deepEqual(await mentorChat('hello'), { configured: false });
});

test('platform validators accept good input and reject bad input', () => {
  assert.equal(v.mockStartSchema.safeParse({ topic: 'Java' }).success, true);
  assert.equal(v.mockStartSchema.safeParse({ topic: 'Mixed' }).success, true);
  assert.equal(v.mockStartSchema.safeParse({ topic: 'Cooking' }).success, false);
  // Regression: "All topics (mixed)" sent no topic and the user saw a bare
  // "Required" banner. Missing/empty topic must mean Mixed, and a bad topic
  // must give a friendly message, never "Required".
  assert.deepEqual(v.mockStartSchema.parse({}), { topic: 'Mixed' });
  assert.deepEqual(v.mockStartSchema.parse({ topic: '' }), { topic: 'Mixed' });
  const bad = v.mockStartSchema.safeParse({ topic: 'Cooking' });
  assert.equal(bad.error.issues[0].message, 'Choose a valid topic for the mock interview');
  assert.equal(v.practicedSchema.safeParse({ questionId: 'java-1', practiced: true }).success, true);
  assert.equal(v.practicedSchema.safeParse({ questionId: 'java-1', practiced: 'yes' }).success, false);
  assert.equal(v.challengeStartSchema.safeParse({ role: 'Java Developer' }).success, true);
  assert.equal(v.challengeStartSchema.safeParse({ role: 'Wizard' }).success, false);
  assert.equal(v.challengeToggleSchema.safeParse({ day: 31, done: true }).success, false);
  assert.equal(v.employerDecisionSchema.safeParse({ decision: 'shortlisted' }).success, true);
  assert.equal(v.employerDecisionSchema.safeParse({ decision: 'maybe' }).success, false);
  assert.equal(v.companySchema.safeParse({ name: 'Acme', website: 'not a url' }).success, false);
  assert.equal(v.companySchema.safeParse({ name: 'Acme', website: 'https://acme.example' }).success, true);
  assert.equal(v.employerJobSchema.safeParse({
    title: 'Java Developer', description: 'Build Spring Boot APIs with our team.',
  }).success, true);
  assert.equal(v.employerJobSchema.safeParse({ title: 'X', description: 'short' }).success, false);
  assert.equal(v.changePasswordSchema.safeParse({
    currentPassword: 'OldPass1', newPassword: 'weak',
  }).success, false);
  assert.equal(v.changePasswordSchema.safeParse({
    currentPassword: 'OldPass1', newPassword: 'NewPass123',
  }).success, true);
  assert.equal(v.applyJobSchema.safeParse({}).success, true);
  assert.equal(v.mentorChatSchema.safeParse({ message: '' }).success, false);
});

test('mock interview client sends Mixed topic, never empty', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const src = fs.readFileSync(
    path.join(__dirname, '../../../client/src/pages/interview/Interview.jsx'), 'utf8',
  );
  assert.match(src, /<option value="Mixed">All topics \(mixed\)<\/option>/);
  assert.match(src, /topic: mockTopic \|\| 'Mixed'/);
  assert.doesNotMatch(src, /topic: mockTopic \|\| undefined/);
});
