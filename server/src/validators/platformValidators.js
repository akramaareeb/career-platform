const { z } = require('zod');
const { CAREER_ROLES } = require('../models/User');
const { WORK_MODES, EXPERIENCE_LEVELS } = require('../models/Job');
const { INTERVIEW_TOPICS } = require('../services/interviewBank');
const { passwordSchema } = require('./authValidators');

const practicedSchema = z.object({
  questionId: z.string().trim().min(1).max(60),
  practiced: z.boolean(),
}).strict();

// "Mixed" = one question from each topic. Missing/empty topic means Mixed
// (the client's "All topics (mixed)" option) — never a bare "Required".
const mockStartSchema = z.object({
  topic: z.preprocess(
    (val) => (val === '' || val == null ? 'Mixed' : val),
    z.enum([...INTERVIEW_TOPICS, 'Mixed'], {
      errorMap: () => ({ message: 'Choose a valid topic for the mock interview' }),
    }),
  ),
}).strict();

const mockAnswerSchema = z.object({
  answer: z.string().trim().max(5000).optional().default(''),
}).strict();

const mentorChatSchema = z.object({
  message: z.string().trim().min(1, 'Type a question for the mentor').max(2000),
}).strict();

const challengeStartSchema = z.object({
  role: z.enum(CAREER_ROLES),
}).strict();

const challengeToggleSchema = z.object({
  day: z.number().int().min(1).max(30),
  done: z.boolean(),
}).strict();

const assessmentSubmitSchema = z.object({
  // -1 means "left unanswered" and simply scores as wrong.
  answers: z.array(z.number().int().min(-1).max(10)).min(1).max(50),
}).strict();

const urlOrEmpty = (max) => z.union([
  z.literal(''), z.string().trim().url('Enter a valid URL').max(max),
]).optional().default('');

const companySchema = z.object({
  name: z.string().trim().min(2, 'Company name is required').max(150),
  website: urlOrEmpty(300),
  location: z.string().trim().max(150).optional().default(''),
  description: z.string().trim().max(3000).optional().default(''),
  industry: z.string().trim().max(120).optional().default(''),
}).strict();

const employerJobSchema = z.object({
  title: z.string().trim().min(3, 'Job title is required').max(150),
  role: z.enum([...CAREER_ROLES, '']).optional().default(''),
  skills: z.array(z.string().trim().min(1).max(50)).max(30).optional().default([]),
  location: z.string().trim().max(150).optional().default(''),
  workMode: z.enum([...WORK_MODES, '']).optional().default(''),
  experienceLevel: z.enum(EXPERIENCE_LEVELS).optional().default('fresher'),
  salary: z.string().trim().max(100).optional().default(''),
  description: z.string().trim().min(20, 'Describe the role in at least 20 characters').max(8000),
  applicationDeadline: z.union([z.literal(''), z.string().trim().max(40)])
    .optional().default(''),
}).strict();

const isActiveSchema = z.object({ isActive: z.boolean() }).strict();

const employerDecisionSchema = z.object({
  decision: z.enum(['shortlisted', 'rejected']),
}).strict();

const applyJobSchema = z.object({
  coverNote: z.string().trim().max(2000).optional().default(''),
}).strict();

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password').max(200),
  newPassword: passwordSchema,
}).strict();

module.exports = {
  practicedSchema, mockStartSchema, mockAnswerSchema, mentorChatSchema,
  challengeStartSchema, challengeToggleSchema, assessmentSubmitSchema,
  companySchema, employerJobSchema, isActiveSchema, employerDecisionSchema,
  applyJobSchema, changePasswordSchema,
};
