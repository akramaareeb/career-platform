const mongoose = require('mongoose');
const Resume = require('../models/Resume');
const RoadmapProgress = require('../models/RoadmapProgress');
const { JobApplication } = require('../models/Job');
const {
  InterviewProgress, MockSession, ChallengeProgress, AssessmentResult,
} = require('../models/Platform');
const {
  INTERVIEW_QUESTIONS, INTERVIEW_TOPICS, questionsForTopic, questionById,
} = require('../services/interviewBank');
const { ASSESSMENTS, ASSESSMENT_SKILLS, canonicalSkill } = require('../services/assessmentBank');
const {
  scoreMockAnswer, computeReadiness, mentorGuidance,
  generateChallengeTasks, challengeSummary, challengeDayFor, scoreAssessment,
} = require('../services/platformLogic');
const { computeAtsScore } = require('../services/atsScore');
const { calculatePercent } = require('../services/roadmaps');
const { isAiConfigured, mentorChat } = require('../services/aiService');
const { notify } = require('../services/notifications');
const { ApiError, asyncHandler } = require('../utils/errors');

// ---- Interview prep -----------------------------------------------------------
async function practicedIds(userId) {
  const doc = await InterviewProgress.findOne({ user: userId }).lean();
  const valid = new Set(INTERVIEW_QUESTIONS.map((item) => item.id));
  return new Set((doc?.practicedQuestionIds || []).filter((id) => valid.has(id)));
}

function interviewProgress(practicedSet) {
  const total = INTERVIEW_QUESTIONS.length;
  return {
    practiced: practicedSet.size,
    total,
    percent: total ? Math.round((practicedSet.size / total) * 100) : 0,
  };
}

// GET /platform/interview/questions?topic=Java
const listInterviewQuestions = asyncHandler(async (req, res) => {
  const rawTopic = req.query.topic ? String(req.query.topic) : '';
  const topic = rawTopic
    ? INTERVIEW_TOPICS.find((t) => t.toLowerCase() === rawTopic.toLowerCase()) || ''
    : '';
  if (rawTopic && !topic) {
    throw new ApiError(400, `Topic must be one of: ${INTERVIEW_TOPICS.join(', ')}`);
  }
  const practiced = await practicedIds(req.user._id);
  const source = topic ? questionsForTopic(topic) : INTERVIEW_QUESTIONS;
  res.json({
    success: true,
    topics: INTERVIEW_TOPICS.map((t) => ({ topic: t, count: questionsForTopic(t).length })),
    questions: source.map((item) => ({
      id: item.id, topic: item.topic, difficulty: item.difficulty,
      question: item.question, answer: item.answer, keyPoints: item.keyPoints,
      practiced: practiced.has(item.id),
    })),
    progress: interviewProgress(practiced),
  });
});

// POST /platform/interview/practiced { questionId, practiced }
const setPracticed = asyncHandler(async (req, res) => {
  const { questionId, practiced } = req.body;
  if (!questionById(questionId)) throw new ApiError(404, 'Question not found');
  const update = practiced
    ? { $addToSet: { practicedQuestionIds: questionId } }
    : { $pull: { practicedQuestionIds: questionId } };
  await InterviewProgress.updateOne(
    { user: req.user._id },
    { ...update, $setOnInsert: { user: req.user._id } },
    { upsert: true },
  );
  const ids = await practicedIds(req.user._id);
  res.json({
    success: true, questionId, practiced, progress: interviewProgress(ids),
  });
});

// ---- Mock interview -------------------------------------------------------------
function shuffled(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function publicQuestion(question, index) {
  return {
    index, id: question.id, question: question.question, topic: question.topic,
  };
}

// POST /platform/mock/start { topic } - 5 questions from the topic,
// or 6 for "Mixed" (one per topic). Model answers are never sent here.
const startMock = asyncHandler(async (req, res) => {
  const { topic } = req.body;
  const picked = topic === 'Mixed'
    ? INTERVIEW_TOPICS.map((t) => shuffled(questionsForTopic(t))[0])
    : shuffled(questionsForTopic(topic)).slice(0, 5);
  const session = await MockSession.create({
    user: req.user._id,
    topic,
    questionIds: picked.map((item) => item.id),
  });
  res.status(201).json({
    success: true,
    sessionId: session._id.toString(),
    total: picked.length,
    question: publicQuestion(picked[0], 0),
  });
});

// POST /platform/mock/:id/answer { answer }
const answerMock = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(404, 'Mock session not found');
  const session = await MockSession.findOne({ _id: req.params.id, user: req.user._id });
  if (!session) throw new ApiError(404, 'Mock session not found');
  if (session.status === 'completed' || session.currentIndex >= session.questionIds.length) {
    throw new ApiError(400, 'This mock interview is already completed. Start a new one.');
  }
  const question = questionById(session.questionIds[session.currentIndex]);
  if (!question) throw new ApiError(500, 'Mock question missing from bank');
  const feedback = scoreMockAnswer(question, req.body.answer);
  session.answers.push({
    questionId: question.id,
    answer: req.body.answer,
    score: feedback.score,
    covered: feedback.covered,
    missing: feedback.missing,
  });
  session.currentIndex += 1;
  const done = session.currentIndex >= session.questionIds.length;
  let summary = null;
  let nextQuestion = null;
  if (done) {
    session.status = 'completed';
    const averageScore = Math.round(
      session.answers.reduce((sum, a) => sum + a.score, 0) / session.answers.length,
    );
    session.averageScore = averageScore;
    summary = { averageScore, answered: session.answers.length };
  } else {
    nextQuestion = publicQuestion(
      questionById(session.questionIds[session.currentIndex]), session.currentIndex,
    );
  }
  await session.save();
  res.json({ success: true, feedback, done, nextQuestion, summary });
});

// ---- Readiness + mentor ---------------------------------------------------------
async function gatherReadiness(user) {
  const [resumes, roadmaps, practiced, applications, bestAssessment, challenge] = await Promise.all([
    Resume.find({ user: user._id }).lean(),
    RoadmapProgress.find({ user: user._id }).lean(),
    practicedIds(user._id),
    JobApplication.countDocuments({ user: user._id, status: { $ne: 'Saved' } }),
    AssessmentResult.findOne({ user: user._id }).sort({ percent: -1 }).lean(),
    ChallengeProgress.findOne({ user: user._id }).lean(),
  ]);
  const bestAts = resumes.length
    ? Math.max(...resumes.map((resume) => computeAtsScore({ resume }).overall))
    : null;
  let roadmapPercent = 0;
  let roadmapRole = '';
  for (const saved of roadmaps) {
    const { percent } = calculatePercent(saved.role, saved.completedTopicIds);
    if (percent >= roadmapPercent) {
      roadmapPercent = percent;
      roadmapRole = saved.role;
    }
  }
  const challengeData = challengeSummary(challenge);
  return computeReadiness({
    profile: user.profile ? user.profile.toObject() : {},
    bestAts,
    roadmapPercent,
    roadmapRole,
    practiced: practiced.size,
    totalQuestions: INTERVIEW_QUESTIONS.length,
    applications,
    bestAssessmentPercent: bestAssessment ? bestAssessment.percent : null,
    challengePercent: challengeData ? challengeData.percent : null,
  });
}

// GET /platform/readiness
const getReadiness = asyncHandler(async (req, res) => {
  res.json({ success: true, readiness: await gatherReadiness(req.user) });
});

// GET /platform/mentor - rule-based guidance from weakest readiness areas.
const getMentor = asyncHandler(async (req, res) => {
  const readiness = await gatherReadiness(req.user);
  res.json({
    success: true,
    guidance: mentorGuidance(readiness),
    readiness,
    aiConfigured: isAiConfigured(),
  });
});

// POST /platform/mentor/chat { message } - real AI only when a provider key
// is configured on the server; otherwise an honest not-configured reply.
const mentorChatHandler = asyncHandler(async (req, res) => {
  if (!isAiConfigured()) {
    return res.json({
      success: true,
      configured: false,
      message: 'AI chat is not configured on this server yet. The rule-based guidance above still works. Add a free GEMINI_API_KEY or GROQ_API_KEY on the server to enable AI mentor chat.',
    });
  }
  const profile = req.user.profile || {};
  const readiness = await gatherReadiness(req.user);
  const contextParts = [
    profile.preferredRole ? `target role: ${profile.preferredRole}` : '',
    (profile.skills || []).length ? `skills: ${profile.skills.slice(0, 15).join(', ')}` : '',
    profile.education ? `education: ${profile.education}` : '',
    `job-readiness score: ${readiness.score}/100`,
  ].filter(Boolean);
  let result;
  try {
    result = await mentorChat(req.body.message, contextParts.join('; '));
  } catch (err) {
    console.error('Mentor AI call failed:', err.message);
    throw new ApiError(502, 'The AI provider could not answer right now. Please try again in a moment.');
  }
  return res.json({ success: true, configured: true, reply: result.reply });
});

// ---- 30-day challenge -------------------------------------------------------------
// GET /platform/challenge
// Also creates today's reminder notification (once per day, deduped) when a
// challenge is running and today's task is not done yet.
const getChallenge = asyncHandler(async (req, res) => {
  const challenge = await ChallengeProgress.findOne({ user: req.user._id }).lean();
  const summary = challengeSummary(challenge);
  if (summary && summary.completed < summary.tasks.length) {
    const today = challengeDayFor(summary.startedAt);
    const todayTask = summary.tasks.find((t) => t.day === today);
    if (todayTask && !todayTask.done) {
      const dayKey = new Date().toISOString().slice(0, 10); // UTC date
      await notify(req.user._id, {
        type: 'challenge_reminder',
        title: `Day ${today} of your 30-day challenge`,
        message: todayTask.title,
        link: '/challenge',
        dedupeKey: `challenge-reminder-${dayKey}`,
      });
    }
  }
  res.json({ success: true, challenge: summary });
});

// POST /platform/challenge/start { role } - (re)starts, resetting progress.
const startChallenge = asyncHandler(async (req, res) => {
  const tasks = generateChallengeTasks(req.body.role);
  if (!tasks) throw new ApiError(400, 'Unknown role for challenge');
  const challenge = await ChallengeProgress.findOneAndUpdate(
    { user: req.user._id },
    { $set: { role: req.body.role, startedAt: new Date(), tasks } },
    { upsert: true, new: true, runValidators: true },
  ).lean();
  res.status(201).json({ success: true, challenge: challengeSummary(challenge) });
});

// POST /platform/challenge/toggle { day, done }
const toggleChallenge = asyncHandler(async (req, res) => {
  const challenge = await ChallengeProgress.findOne({ user: req.user._id });
  if (!challenge) throw new ApiError(404, 'No active challenge. Start one first.');
  const task = challenge.tasks.find((t) => t.day === req.body.day);
  if (!task) throw new ApiError(404, 'Challenge day not found');
  task.done = req.body.done;
  task.doneAt = req.body.done ? new Date() : undefined;
  await challenge.save();
  const summary = challengeSummary(challenge.toObject());
  if (summary.completed === summary.tasks.length && summary.tasks.length > 0) {
    await notify(req.user._id, {
      type: 'challenge_complete',
      title: '30-day challenge complete',
      message: `You finished all 30 days of the ${summary.role} challenge. Time to apply with confidence.`,
      link: '/jobs',
      dedupeKey: `challenge-complete-${new Date(summary.startedAt).getTime()}`,
    });
  }
  res.json({ success: true, challenge: summary });
});

// ---- Skill assessments -------------------------------------------------------------
// GET /platform/assessments
const listAssessments = asyncHandler(async (req, res) => {
  const skills = await Promise.all(ASSESSMENT_SKILLS.map(async (skill) => {
    const [count, last] = await Promise.all([
      AssessmentResult.countDocuments({ user: req.user._id, skill }),
      AssessmentResult.findOne({ user: req.user._id, skill }).sort({ createdAt: -1 }).lean(),
    ]);
    return {
      skill,
      count: ASSESSMENTS[skill].length,
      attempts: count,
      lastResult: last ? { percent: last.percent, createdAt: last.createdAt } : null,
    };
  }));
  res.json({ success: true, skills });
});

// GET /platform/assessments/:skill - correct answers are NEVER included.
const getAssessment = asyncHandler(async (req, res) => {
  const skill = canonicalSkill(req.params.skill);
  if (!skill) throw new ApiError(404, 'Assessment not found');
  res.json({
    success: true,
    skill,
    questions: ASSESSMENTS[skill].map((item) => ({
      id: item.id, question: item.question, options: item.options, topic: item.topic,
    })),
  });
});

// POST /platform/assessments/:skill/submit { answers: number[] }
const submitAssessment = asyncHandler(async (req, res) => {
  const skill = canonicalSkill(req.params.skill);
  if (!skill) throw new ApiError(404, 'Assessment not found');
  const questions = ASSESSMENTS[skill];
  if (req.body.answers.length !== questions.length) {
    throw new ApiError(400, `Answer all ${questions.length} questions before submitting`);
  }
  const invalid = req.body.answers.some(
    (answer, i) => answer < -1 || answer >= questions[i].options.length,
  );
  if (invalid) throw new ApiError(400, 'One or more answers are invalid');
  const result = scoreAssessment(skill, req.body.answers);
  await AssessmentResult.create({
    user: req.user._id,
    skill,
    score: result.score,
    total: result.total,
    percent: result.percent,
    weakTopics: result.weakTopics,
    answers: req.body.answers,
  });
  res.json({ success: true, ...result });
});

module.exports = {
  listInterviewQuestions, setPracticed, startMock, answerMock,
  getReadiness, getMentor, mentorChatHandler,
  getChallenge, startChallenge, toggleChallenge,
  listAssessments, getAssessment, submitAssessment,
};
