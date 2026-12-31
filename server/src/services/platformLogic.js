// Pure, rule-based platform logic: mock-interview feedback, readiness score,
// mentor guidance, 30-day challenge generation/streak and MCQ scoring.
// Everything here is transparent and unit-tested; nothing pretends to be AI.
const { getRoadmap } = require('./roadmaps');
const { ASSESSMENTS } = require('./assessmentBank');

const round1 = (n) => Math.round(n * 10) / 10;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

// ---- Mock interview feedback ------------------------------------------------
const STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'is', 'are', 'for', 'with',
  'on', 'by', 'using', 'use', 'used', 'from', 'into', 'than', 'then', 'that',
  'this', 'it', 'its', 'as', 'at', 'be', 'can', 'you', 'your',
]);

function normalizeText(text) {
  return ` ${String(text || '').toLowerCase().replace(/[^a-z0-9+#.]+/g, ' ')} `;
}

function contentWords(phrase) {
  return String(phrase).toLowerCase().replace(/[^a-z0-9+#.]+/g, ' ')
    .split(/\s+/).filter((w) => w.length > 1 && !STOPWORDS.has(w));
}

// A key point counts as covered when its phrase appears, or at least 60% of
// its content words appear in the answer (so natural wording still counts).
function keyPointCovered(keyPoint, normalizedAnswer) {
  const phrase = String(keyPoint).toLowerCase().replace(/[^a-z0-9+#.]+/g, ' ').trim();
  if (phrase && normalizedAnswer.includes(` ${phrase} `)) return true;
  const words = contentWords(keyPoint);
  if (!words.length) return false;
  const present = words.filter((w) => normalizedAnswer.includes(` ${w} `)
    || normalizedAnswer.includes(` ${w}s `));
  return present.length / words.length >= 0.6;
}

// Rule-based practice feedback: keyword coverage of the model answer's key
// points, scaled by answer length. Labelled honestly - this is not AI and
// cannot judge correctness beyond keyword presence.
function scoreMockAnswer(question, answer) {
  const text = String(answer || '').trim();
  const words = text ? text.split(/\s+/).length : 0;
  const normalized = normalizeText(text);
  const keyPoints = question.keyPoints || [];
  const covered = keyPoints.filter((kp) => keyPointCovered(kp, normalized));
  const missing = keyPoints.filter((kp) => !covered.includes(kp));
  const coverage = keyPoints.length ? covered.length / keyPoints.length : 0;
  // Very short answers cannot show understanding even with keywords stuffed in.
  const lengthFactor = words === 0 ? 0 : words < 10 ? 0.4 : words < 25 ? 0.65
    : words < 45 ? 0.85 : 1;
  const score = Math.round(coverage * 100 * lengthFactor);
  const lengthNote = words === 0
    ? 'No answer given. Try speaking for 1-2 minutes, like in a real interview.'
    : words < 25
      ? `Short answer (${words} words). Aim for 60-120 words: definition, how it works, and one example.`
      : words < 45
        ? `Decent length (${words} words). Add an example to make it stronger.`
        : `Good length (${words} words) for a spoken interview answer.`;
  const message = score >= 80
    ? 'Strong answer - you covered most key points. Compare with the model answer for polish.'
    : score >= 55
      ? `Good start. Add the missing points: ${missing.join('; ')}.`
      : score > 0
        ? `Keep practising. Focus on: ${missing.join('; ')}. Read the model answer, then retry in your own words.`
        : 'No key points matched yet. Read the model answer, close it, and explain the idea in your own words.';
  return {
    score, covered, missing, lengthNote, message,
    label: 'Practice feedback (rule-based, not AI)',
  };
}

// ---- Readiness score ----------------------------------------------------------
// Transparent breakdown, max total 100:
//   profile 20, resume ATS 25, roadmap 20, interview practice 15,
//   applications 10, assessment + challenge 10 (5 + 5).
function profileScore(profile = {}) {
  const skills = (profile.skills || []).filter(Boolean).length;
  const projects = (profile.projects || []).length;
  let score = 0;
  if ((profile.education || '').trim()) score += 3;
  if (profile.graduationYear) score += 2;
  score += (Math.min(skills, 5) / 5) * 5;
  score += projects >= 2 ? 4 : projects === 1 ? 3 : 0;
  if (profile.preferredRole) score += 3;
  if ((profile.preferredLocation || '').trim()) score += 1;
  if (profile.workMode) score += 1;
  if ((profile.experience || '').trim() || (profile.certifications || []).length) score += 1;
  return round1(clamp(score, 0, 20));
}

function computeReadiness({
  profile = {}, bestAts = null, roadmapPercent = 0, roadmapRole = '',
  practiced = 0, totalQuestions = 0, applications = 0,
  bestAssessmentPercent = null, challengePercent = null,
} = {}) {
  const breakdown = [
    {
      label: 'Profile completeness',
      score: profileScore(profile),
      max: 20,
      detail: 'Education, graduation year, skills, projects, target role, location and work mode from your profile.',
    },
    {
      label: 'Resume ATS score',
      score: bestAts === null || bestAts === undefined ? 0 : round1((clamp(bestAts, 0, 100) / 100) * 25),
      max: 25,
      detail: bestAts === null || bestAts === undefined
        ? 'No saved resume yet. Build one in Resume Studio to earn these points.'
        : `Best saved resume scores ${Math.round(bestAts)}/100 on the rule-based ATS check.`,
    },
    {
      label: 'Roadmap progress',
      score: round1((clamp(roadmapPercent || 0, 0, 100) / 100) * 20),
      max: 20,
      detail: roadmapRole
        ? `${Math.round(roadmapPercent || 0)}% of the ${roadmapRole} roadmap topics completed.`
        : 'No roadmap progress saved yet. Pick your target role roadmap and tick topics as you learn.',
    },
    {
      label: 'Interview practice',
      score: totalQuestions ? round1((clamp(practiced, 0, totalQuestions) / totalQuestions) * 15) : 0,
      max: 15,
      detail: `${practiced} of ${totalQuestions} interview questions marked practiced.`,
    },
    {
      label: 'Applications',
      // Scaled: 2 points per tracked application, capped at 5 applications.
      score: round1(clamp(applications * 2, 0, 10)),
      max: 10,
      detail: applications
        ? `${applications} application(s) tracked. Full points at 5 tracked applications.`
        : 'No applications tracked yet. Apply to matching jobs and track them here.',
    },
    {
      label: 'Assessments & 30-day challenge',
      score: round1(
        ((bestAssessmentPercent === null || bestAssessmentPercent === undefined
          ? 0 : clamp(bestAssessmentPercent, 0, 100) / 100) * 5)
        + ((challengePercent === null || challengePercent === undefined
          ? 0 : clamp(challengePercent, 0, 100) / 100) * 5),
      ),
      max: 10,
      detail: `Best assessment ${bestAssessmentPercent === null || bestAssessmentPercent === undefined ? 'not taken' : `${Math.round(bestAssessmentPercent)}%`}; `
        + `challenge ${challengePercent === null || challengePercent === undefined ? 'not started' : `${Math.round(challengePercent)}% complete`}.`,
    },
  ];
  const score = Math.round(breakdown.reduce((sum, b) => sum + b.score, 0));
  return { score: clamp(score, 0, 100), breakdown };
}

// ---- Mentor guidance (rule-based, from weakest readiness areas) -------------
const GUIDANCE_BY_LABEL = {
  'Profile completeness': {
    title: 'Complete your profile',
    text: 'Add your education, skills, projects and target role. A complete profile improves job matching and readiness.',
    to: '/profile',
  },
  'Resume ATS score': {
    title: 'Improve your resume',
    text: 'Build or polish your resume in Resume Studio: summary, 5+ honest skills, project problem statements and links raise the ATS score.',
    to: '/resume',
  },
  'Roadmap progress': {
    title: 'Follow your role roadmap',
    text: 'Work through your target role roadmap phase by phase and tick topics only when you can explain them.',
    to: '/roadmap',
  },
  'Interview practice': {
    title: 'Practise interview questions',
    text: 'Answer questions out loud, compare with the model answer, and mark them practiced. Try a mock interview for feedback.',
    to: '/interview',
  },
  Applications: {
    title: 'Apply and track applications',
    text: 'Apply to matching fresher jobs and internships, and track every application so follow-ups are not missed.',
    to: '/jobs',
  },
  'Assessments & 30-day challenge': {
    title: 'Take an assessment / start the challenge',
    text: 'A short MCQ assessment shows your weak topics, and the 30-day challenge turns your roadmap into daily tasks.',
    to: '/challenge',
  },
};

function mentorGuidance(readiness) {
  const weakest = [...(readiness.breakdown || [])]
    .sort((a, b) => (a.score / a.max) - (b.score / b.max))
    .filter((b) => b.score < b.max);
  if (!weakest.length) {
    return [{
      title: 'You are job-ready on paper',
      text: 'Every readiness area is full. Keep applying, practise mock interviews weekly, and tailor your resume per job.',
      to: '/jobs',
    }];
  }
  return weakest.slice(0, 4).map((b) => GUIDANCE_BY_LABEL[b.label]).filter(Boolean);
}

// ---- 30-day challenge ---------------------------------------------------------
// 30 tasks generated from the role roadmap: per phase, 3 topic tasks + the
// phase mini-project (6 phases x 4 = 24), then 3 interview-prep tasks from
// the roadmap focus list and 3 application tasks = 30.
function generateChallengeTasks(role) {
  const roadmap = getRoadmap(role);
  if (!roadmap) return null;
  const tasks = [];
  const push = (title, detail) => tasks.push({
    day: tasks.length + 1, title, detail, done: false,
  });
  for (const phase of roadmap.phases) {
    for (const topic of phase.topics.slice(0, 3)) {
      push(`Learn: ${topic.title}`,
        `${topic.whatToLearn} (Phase: ${phase.title}. Tick this only when you can explain it without notes.)`);
    }
    push(`Build: ${phase.miniProject}`,
      `Milestone to reach: ${phase.milestone} Push the code to GitHub when it works.`);
  }
  const focus = roadmap.interviewPrepFocus || [];
  for (let i = 0; i < 3; i += 1) {
    push(`Interview prep: ${focus[i] || 'core concepts revision'}`,
      'Practise answering out loud for 30-45 minutes. Use the Interview Prep questions and mark them practiced.');
  }
  const jobTypes = (roadmap.targetJobTypes || []).join(', ') || role;
  push(`Apply: shortlist ${role} openings`,
    `Find 5 real openings (${jobTypes}) that match your skills. Save them and note deadlines. Never pay any fee to apply.`);
  push('Apply: tailor your resume and apply',
    'Tailor your resume summary and skills order to one job description (only skills you truly have), then submit the application and track it.');
  push('Apply: follow up and keep the routine',
    'Check replies, follow up politely where a week has passed, apply to 2-3 more matching roles, and plan your next 30 days from the roadmap.');
  // Safety net if a future roadmap has fewer phases: pad with revision days
  // so the challenge is always exactly 30 tasks.
  while (tasks.length < 30) {
    push(`Revise and build: ${role} practice day ${tasks.length + 1}`,
      'Revise one roadmap topic, improve a project, and practise 3 interview questions out loud.');
  }
  return tasks.slice(0, 30);
}

// Streak = number of consecutive completed days ending at the highest
// completed day. Simple and honest: it rewards finishing a run of days in
// order, and does not depend on calendar dates (a missed calendar day does
// not erase progress). Example: days 1,2,3,5 done -> highest is 5, day 4 is
// not done, so streak is 1.
function computeStreak(tasks = []) {
  const doneDays = new Set(tasks.filter((t) => t.done).map((t) => t.day));
  if (!doneDays.size) return 0;
  let day = Math.max(...doneDays);
  let streak = 0;
  while (doneDays.has(day)) {
    streak += 1;
    day -= 1;
  }
  return streak;
}

function challengeSummary(challenge) {
  if (!challenge) return null;
  const tasks = (challenge.tasks || []).map((t) => ({
    day: t.day, title: t.title, detail: t.detail, done: Boolean(t.done),
  })).sort((a, b) => a.day - b.day);
  const completed = tasks.filter((t) => t.done).length;
  return {
    role: challenge.role,
    startedAt: challenge.startedAt,
    tasks,
    completed,
    streak: computeStreak(tasks),
    percent: tasks.length ? Math.round((completed / tasks.length) * 100) : 0,
  };
}

// Which challenge day is "today" (1-based, clamped to 1..30)?
function challengeDayFor(startedAt, now = new Date()) {
  const start = new Date(startedAt).getTime();
  if (Number.isNaN(start)) return 1;
  const diffDays = Math.floor((now.getTime() - start) / (24 * 60 * 60 * 1000));
  return clamp(diffDays + 1, 1, 30);
}

// ---- MCQ assessment scoring ---------------------------------------------------
function scoreAssessment(skill, answers) {
  const questions = ASSESSMENTS[skill] || [];
  let score = 0;
  const weak = new Set();
  const results = questions.map((question, i) => {
    const correct = answers[i] === question.correctIndex;
    if (correct) score += 1;
    else weak.add(question.topic);
    return {
      id: question.id, correct, correctIndex: question.correctIndex,
      explanation: question.explanation,
    };
  });
  return {
    score,
    total: questions.length,
    percent: questions.length ? Math.round((score / questions.length) * 100) : 0,
    weakTopics: [...weak],
    results,
  };
}

module.exports = {
  scoreMockAnswer, keyPointCovered,
  computeReadiness, profileScore, mentorGuidance, GUIDANCE_BY_LABEL,
  generateChallengeTasks, computeStreak, challengeSummary, challengeDayFor,
  scoreAssessment,
};
