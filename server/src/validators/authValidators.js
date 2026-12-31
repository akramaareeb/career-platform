const { z } = require('zod');
const { CAREER_ROLES } = require('../models/User');

const password = z.string().min(8, 'Password must be at least 8 characters')
  .regex(/[a-z]/, 'Password needs a lowercase letter')
  .regex(/[A-Z]/, 'Password needs an uppercase letter')
  .regex(/[0-9]/, 'Password needs a number');

const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email(),
  password,
  // Self-registration can never create an ADMIN.
  role: z.enum(['USER', 'EMPLOYER']).optional().default('USER'),
}).strict();

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
}).strict();

const verifyOtpSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  otp: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code from your email'),
}).strict();

const resendOtpSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
}).strict();

const forgotSchema = z.object({ email: z.string().trim().toLowerCase().email() }).strict();

const resetSchema = z.object({
  token: z.string().min(10),
  password,
}).strict();

const projectSchema = z.object({
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(1000).optional().default(''),
  techStack: z.array(z.string().trim().max(50)).max(20).optional().default([]),
  liveUrl: z.string().trim().max(300).optional().default(''),
  githubUrl: z.string().trim().max(300).optional().default(''),
}).strict();

// No defaults here: saveProfile merges the payload over the stored
// profile, so an omitted field must stay omitted — a default ''/[] would
// wipe education/projects/role on a partial edit (e.g. Settings skills).
const profileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  education: z.string().trim().max(200).optional(),
  graduationYear: z.number().int().min(1990).max(2100).optional(),
  skills: z.array(z.string().trim().min(1).max(50)).max(50).optional(),
  projects: z.array(projectSchema).max(20).optional(),
  certifications: z.array(z.string().trim().max(120)).max(20).optional(),
  experience: z.string().trim().max(1000).optional(),
  preferredRole: z.enum([...CAREER_ROLES, '']).optional(),
  preferredLocation: z.string().trim().max(120).optional(),
  workMode: z.enum(['remote', 'hybrid', 'onsite', 'any', '']).optional(),
}).strict();

function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const message = result.error.issues.map((i) => (
        // Never show a bare zod "Required" — name the missing field.
        i.message === 'Required' && i.path.length
          ? `${i.path.join('.')} is required`
          : i.message
      )).join('; ');
      return res.status(400).json({ success: false, message });
    }
    req.body = result.data;
    return next();
  };
}

module.exports = {
  registerSchema, verifyOtpSchema, resendOtpSchema,
  loginSchema, forgotSchema, resetSchema, profileSchema, validate, passwordSchema: password,
};
