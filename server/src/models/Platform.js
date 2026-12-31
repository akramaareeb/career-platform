const mongoose = require('mongoose');
const { CAREER_ROLES } = require('./User');

// Models for interview prep, mock interviews, the 30-day challenge,
// skill assessments, employer company profiles and notifications.
// Ownership is always req.user - the client never sends a user id.

// ---- Interview question practice -------------------------------------------
const interviewProgressSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
  practicedQuestionIds: { type: [String], default: [] },
}, { timestamps: true });
const InterviewProgress = mongoose.model('InterviewProgress', interviewProgressSchema);

// ---- Mock interview sessions (rule-based feedback, never fake AI) ----------
const mockAnswerSchema = new mongoose.Schema({
  questionId: { type: String, required: true },
  answer: { type: String, maxlength: 5000, default: '' },
  score: { type: Number, min: 0, max: 100, default: 0 },
  covered: { type: [String], default: [] },
  missing: { type: [String], default: [] },
  answeredAt: { type: Date, default: Date.now },
}, { _id: false });

const mockSessionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  topic: { type: String, trim: true, maxlength: 60, required: true },
  questionIds: { type: [String], required: true },
  answers: { type: [mockAnswerSchema], default: [] },
  currentIndex: { type: Number, default: 0 },
  status: { type: String, enum: ['active', 'completed'], default: 'active', index: true },
  averageScore: { type: Number, min: 0, max: 100 },
}, { timestamps: true });
mockSessionSchema.index({ user: 1, createdAt: -1 });
const MockSession = mongoose.model('MockSession', mockSessionSchema);

// ---- 30-day challenge -------------------------------------------------------
const challengeTaskSchema = new mongoose.Schema({
  day: { type: Number, min: 1, max: 30, required: true },
  title: { type: String, trim: true, maxlength: 250, required: true },
  detail: { type: String, trim: true, maxlength: 1500, default: '' },
  done: { type: Boolean, default: false },
  doneAt: { type: Date },
}, { _id: false });

const challengeProgressSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
  role: { type: String, enum: CAREER_ROLES, required: true },
  startedAt: { type: Date, default: Date.now },
  tasks: { type: [challengeTaskSchema], default: [] },
}, { timestamps: true });
const ChallengeProgress = mongoose.model('ChallengeProgress', challengeProgressSchema);

// ---- Skill assessments (MCQ; correct answers live only in server code) -----
const assessmentResultSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  skill: { type: String, trim: true, maxlength: 60, required: true, index: true },
  score: { type: Number, min: 0, required: true },
  total: { type: Number, min: 1, required: true },
  percent: { type: Number, min: 0, max: 100, required: true },
  weakTopics: { type: [String], default: [] },
  answers: { type: [Number], default: [] },
}, { timestamps: true });
assessmentResultSchema.index({ user: 1, skill: 1, createdAt: -1 });
const AssessmentResult = mongoose.model('AssessmentResult', assessmentResultSchema);

// ---- Employer company profile ----------------------------------------------
const companySchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
  name: { type: String, trim: true, maxlength: 150, required: true },
  website: { type: String, trim: true, maxlength: 300, default: '' },
  location: { type: String, trim: true, maxlength: 150, default: '' },
  description: { type: String, trim: true, maxlength: 3000, default: '' },
  industry: { type: String, trim: true, maxlength: 120, default: '' },
}, { timestamps: true });
const Company = mongoose.model('Company', companySchema);

// ---- Notifications ----------------------------------------------------------
const NOTIFICATION_TYPES = [
  'application_received', 'application_decision', 'challenge_reminder',
  'challenge_complete', 'general',
];

const notificationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, enum: NOTIFICATION_TYPES, default: 'general' },
  title: { type: String, trim: true, maxlength: 200, required: true },
  message: { type: String, trim: true, maxlength: 1000, default: '' },
  link: { type: String, trim: true, maxlength: 300, default: '' },
  isRead: { type: Boolean, default: false, index: true },
  // Optional dedupe key (e.g. one challenge reminder per day per user).
  dedupeKey: { type: String, maxlength: 200 },
}, { timestamps: true });
notificationSchema.index({ user: 1, createdAt: -1 });
notificationSchema.index(
  { user: 1, dedupeKey: 1 },
  { unique: true, partialFilterExpression: { dedupeKey: { $type: 'string' } } },
);
const Notification = mongoose.model('Notification', notificationSchema);

module.exports = {
  InterviewProgress, MockSession, ChallengeProgress,
  AssessmentResult, Company, Notification, NOTIFICATION_TYPES,
};
