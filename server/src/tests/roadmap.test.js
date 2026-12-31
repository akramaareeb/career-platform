process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'test-access-secret-for-roadmap-tests';
process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test-refresh-secret-for-roadmap-tests';

const { test } = require('node:test');
const assert = require('node:assert');
const {
  ROADMAPS, LEVELS, getRoadmap, listRoadmapSummaries, topicIdsFor,
  validateCompletedTopicIds, calculatePercent, normalizeSkills,
  topicMatchesKnownSkills, tailorRoadmap,
} = require('../services/roadmaps');
const { CAREER_ROLES } = require('../models/User');
const { progressSchema } = require('../validators/roadmapValidators');
const RoadmapProgress = require('../models/RoadmapProgress');

test('roadmap data covers exactly the 10 career roles', () => {
  assert.equal(ROADMAPS.length, 10);
  assert.deepEqual(ROADMAPS.map((r) => r.role).sort(), [...CAREER_ROLES].sort());
  assert.deepEqual(listRoadmapSummaries().map((r) => r.role), ROADMAPS.map((r) => r.role));
});

test('every roadmap has 5-6 ordered phases with complete fields', () => {
  for (const roadmap of ROADMAPS) {
    assert.ok(roadmap.phases.length >= 5 && roadmap.phases.length <= 6, roadmap.role);
    assert.ok(roadmap.summary.length > 20, roadmap.role);
    assert.ok(roadmap.whenToStartApplying.length > 20, roadmap.role);
    assert.ok(roadmap.targetJobTypes.length >= 3, roadmap.role);
    assert.ok(roadmap.interviewPrepFocus.length >= 3, roadmap.role);
    assert.ok(
      roadmap.applyFromPhase >= 1 && roadmap.applyFromPhase <= roadmap.phases.length,
      `${roadmap.role} applyFromPhase`,
    );
    for (const phase of roadmap.phases) {
      assert.ok(phase.title, roadmap.role);
      assert.ok(Number.isInteger(phase.durationWeeks) && phase.durationWeeks > 0, phase.title);
      assert.ok(phase.topics.length >= 3, phase.title);
      assert.ok(phase.miniProject.length > 20, phase.title);
      assert.ok(phase.milestone.length > 20, phase.title);
      for (const topic of phase.topics) {
        assert.ok(topic.id && topic.title, phase.title);
        assert.ok(topic.whatToLearn.length > 20, topic.id);
        assert.ok(Array.isArray(topic.skills), topic.id);
      }
    }
  }
});

test('topic ids are unique across all roles', () => {
  const ids = ROADMAPS.flatMap((r) => topicIdsFor(r.role));
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.length >= 200);
});

test('progress validation accepts only topic ids from that role and dedupes', () => {
  const [first, second] = topicIdsFor('Java Developer');
  const ok = validateCompletedTopicIds('Java Developer', [first, second, first, '']);
  assert.equal(ok.valid, true);
  assert.deepEqual(ok.cleaned, [first, second]);

  // A real id from another role is still invalid here.
  const foreign = topicIdsFor('Data Analyst')[0];
  const bad = validateCompletedTopicIds('Java Developer', [first, foreign, 'nope-123']);
  assert.equal(bad.valid, false);
  assert.deepEqual(bad.invalid, [foreign, 'nope-123']);
  assert.deepEqual(bad.cleaned, [first]);

  assert.equal(validateCompletedTopicIds('Wizard', [first]).valid, false);
  assert.deepEqual(validateCompletedTopicIds('Java Developer', undefined), {
    valid: true, cleaned: [], invalid: [],
  });
});

test('progress schema enforces level, caps and rejects injected fields', () => {
  for (const level of LEVELS) {
    assert.equal(progressSchema.safeParse({ level, knownSkills: ['Java'], completedTopicIds: [] }).success, true);
  }
  assert.equal(progressSchema.safeParse({}).success, true); // defaults
  assert.equal(progressSchema.safeParse({ level: 'expert' }).success, false);
  assert.equal(progressSchema.safeParse({ user: 'someone-else' }).success, false);
  assert.equal(progressSchema.safeParse({ role: 'Java Developer' }).success, false);
  assert.equal(progressSchema.safeParse({ knownSkills: Array(51).fill('Java') }).success, false);
  assert.equal(progressSchema.safeParse({ completedTopicIds: Array(201).fill('x') }).success, false);
  assert.equal(progressSchema.safeParse({ knownSkills: [''] }).success, false);
});

test('percent calculation: 0, partial, full, duplicates and invalid ids', () => {
  const ids = topicIdsFor('QA Tester');
  assert.deepEqual(calculatePercent('QA Tester', []), {
    completedCount: 0, totalTopics: ids.length, percent: 0,
  });
  const half = ids.slice(0, Math.floor(ids.length / 2));
  const partial = calculatePercent('QA Tester', half);
  assert.equal(partial.completedCount, half.length);
  assert.equal(partial.percent, Math.round((half.length / ids.length) * 100));
  assert.equal(calculatePercent('QA Tester', ids).percent, 100);
  // Duplicates and foreign ids never inflate the count.
  const inflated = calculatePercent('QA Tester', [...ids, ...ids, 'foreign-id']);
  assert.equal(inflated.completedCount, ids.length);
  assert.equal(inflated.percent, 100);
  assert.deepEqual(calculatePercent('Wizard', ids), { completedCount: 0, totalTopics: 0, percent: 0 });
});

test('known skills flag topics as maybeKnown but never complete them', () => {
  const roadmap = getRoadmap('Frontend Developer');
  const htmlTopic = roadmap.phases[0].topics.find((topic) => topic.id === 'fe-html');
  assert.equal(topicMatchesKnownSkills(htmlTopic, ['html']), true);
  assert.equal(topicMatchesKnownSkills(htmlTopic, ['Python']), false);
  assert.equal(topicMatchesKnownSkills(htmlTopic, []), false);

  const tailored = tailorRoadmap(roadmap, ['HTML', 'CSS']);
  const flagged = tailored.phases.flatMap((phase) => phase.topics).filter((topic) => topic.maybeKnown);
  assert.ok(flagged.length >= 2);
  // Tailoring carries no completion state at all.
  for (const phase of tailored.phases) {
    for (const topic of phase.topics) assert.equal(topic.completed, undefined);
  }
  assert.equal(tailored.phases[tailored.applyFromPhase - 1].isApplyFromPhase, true);
  assert.ok(tailored.durationNote.includes('estimates'));
});

test('normalizeSkills trims, dedupes case-insensitively and caps', () => {
  assert.deepEqual(normalizeSkills([' Java ', 'java', 'SQL', '', null]), ['Java', 'SQL']);
  assert.equal(normalizeSkills(Array.from({ length: 80 }, (_, i) => `Skill ${i}`)).length, 50);
});

test('RoadmapProgress model has unique user+role index and level enum', () => {
  const indexes = RoadmapProgress.schema.indexes();
  const unique = indexes.find(([fields, options]) => fields.user === 1 && fields.role === 1 && options.unique);
  assert.ok(unique, 'unique user+role index exists');
  assert.deepEqual(RoadmapProgress.schema.path('level').enumValues, LEVELS);
  assert.deepEqual(RoadmapProgress.schema.path('role').enumValues, CAREER_ROLES);
  assert.ok(RoadmapProgress.schema.path('createdAt'));
  assert.ok(RoadmapProgress.schema.path('updatedAt'));
});
