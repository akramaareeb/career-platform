const { z } = require('zod');
const { CAREER_ROLES } = require('../models/User');
const { TEMPLATES } = require('../models/Resume');

const str = (max) => z.string().trim().max(max).optional().default('');
const strList = (maxItems, maxLen) => z.array(z.string().trim().min(1).max(maxLen)).max(maxItems).optional().default([]);

const resumeSchema = z.object({
  title: z.string().trim().min(1).max(200).optional().default('My Resume'),
  targetRole: z.enum([...CAREER_ROLES, '']).optional().default(''),
  template: z.enum(TEMPLATES).optional().default('navy'),
  personal: z.object({
    fullName: str(120), headline: str(250),
    email: z.union([z.literal(''), z.string().trim().email().max(150)]).optional().default(''),
    phone: str(30), location: str(120), linkedin: str(300), github: str(300), portfolio: str(300),
  }).strict().optional().default({}),
  summary: str(4000),
  skills: strList(80, 80),
  education: z.array(z.object({
    degree: z.string().trim().min(1).max(250), institution: str(300), year: str(20), score: str(40),
  }).strict()).max(10).optional().default([]),
  projects: z.array(z.object({
    title: z.string().trim().min(1).max(200), description: str(4000),
    techStack: strList(30, 80), liveUrl: str(300), githubUrl: str(300),
  }).strict()).max(15).optional().default([]),
  certifications: strList(30, 600),
  experience: z.array(z.object({
    title: z.string().trim().min(1).max(250), company: str(300), duration: str(120), description: str(4000),
  }).strict()).max(15).optional().default([]),
  achievements: strList(30, 600),
}).strict();

const analyzeSchema = z.object({
  resumeId: z.string().trim().max(40).optional(),
  resumeText: z.string().max(30000).optional().default(''),
  jobDescription: z.string().max(30000).optional().default(''),
  targetRole: z.enum([...CAREER_ROLES, '']).optional().default(''),
}).strict();

const aiImproveSchema = z.object({
  section: z.enum(['summary', 'project', 'experience', 'bullet']),
  text: z.string().trim().min(10).max(3000),
}).strict();

module.exports = { resumeSchema, analyzeSchema, aiImproveSchema };
