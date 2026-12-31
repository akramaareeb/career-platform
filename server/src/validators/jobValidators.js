const { z } = require('zod');
const { CAREER_ROLES } = require('../models/User');
const { WORK_MODES, EXPERIENCE_LEVELS, APPLICATION_STATUSES } = require('../models/Job');

const urlOrEmpty = z.union([z.literal(''), z.string().trim().url().max(500)]).optional().default('');
const dateOrNull = z.union([z.literal(''), z.string().trim().max(40)]).optional().default('');

const jobQuerySchema = z.object({
  q: z.string().trim().max(120).optional().default(''),
  role: z.enum([...CAREER_ROLES, '']).optional().default(''),
  skill: z.string().trim().max(60).optional().default(''),
  location: z.string().trim().max(120).optional().default(''),
  workMode: z.enum([...WORK_MODES, '']).optional().default(''),
  experienceLevel: z.enum([...EXPERIENCE_LEVELS, '']).optional().default(''),
  page: z.coerce.number().int().min(1).max(1000).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
}).strict();

const applicationSchema = z.object({
  jobId: z.string().trim().max(40).optional().default(''),
  company: z.string().trim().min(1).max(150),
  title: z.string().trim().min(1).max(150),
  jobUrl: urlOrEmpty,
  source: z.string().trim().max(80).optional().default(''),
  status: z.enum(APPLICATION_STATUSES).optional().default('Applied'),
  appliedDate: dateOrNull,
  followUpDate: dateOrNull,
  notes: z.string().trim().max(2000).optional().default(''),
}).strict();

const statusSchema = z.object({ status: z.enum(APPLICATION_STATUSES) }).strict();

module.exports = { jobQuerySchema, applicationSchema, statusSchema };
