const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { env } = require('../config/env');

const ROLES = ['USER', 'EMPLOYER', 'ADMIN'];
const CAREER_ROLES = [
  'Frontend Developer', 'Backend Developer', 'Full Stack Developer', 'Java Developer',
  'Python Developer', 'React Developer', 'Node.js Developer', 'Software Engineer',
  'QA Tester', 'Data Analyst',
];

const projectSchema = new mongoose.Schema({
  title: { type: String, trim: true, maxlength: 120, required: true },
  description: { type: String, trim: true, maxlength: 1000, default: '' },
  techStack: { type: [String], default: [] },
  liveUrl: { type: String, trim: true, maxlength: 300, default: '' },
  githubUrl: { type: String, trim: true, maxlength: 300, default: '' },
}, { _id: false });

const profileSchema = new mongoose.Schema({
  education: { type: String, trim: true, maxlength: 200, default: '' },
  graduationYear: { type: Number, min: 1990, max: 2100 },
  skills: { type: [String], default: [] },
  projects: { type: [projectSchema], default: [] },
  certifications: { type: [String], default: [] },
  experience: { type: String, trim: true, maxlength: 1000, default: '' },
  preferredRole: { type: String, enum: [...CAREER_ROLES, ''], default: '' },
  preferredLocation: { type: String, trim: true, maxlength: 120, default: '' },
  workMode: { type: String, enum: ['remote', 'hybrid', 'onsite', 'any', ''], default: '' },
  onboardingCompleted: { type: Boolean, default: false },
}, { _id: false });

const refreshSessionSchema = new mongoose.Schema({
  tokenHash: { type: String, required: true },
  sid: { type: String, required: true },
  device: { type: String, default: '' },
  expiresAt: { type: Date, required: true },
  createdAt: { type: Date, default: Date.now },
}, { _id: false });

const userSchema = new mongoose.Schema({
  name: { type: String, trim: true, maxlength: 80, required: true },
  email: {
    type: String, trim: true, lowercase: true, required: true, unique: true, index: true,
    match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Invalid email'],
  },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ROLES, default: 'USER', index: true },
  isActive: { type: Boolean, default: true },
  isEmailVerified: { type: Boolean, default: false },
  profile: { type: profileSchema, default: () => ({}) },
  refreshSessions: { type: [refreshSessionSchema], default: [], select: false },
  passwordResetTokenHash: { type: String, select: false },
  passwordResetExpiresAt: { type: Date, select: false },
  emailVerifyTokenHash: { type: String, select: false },
  emailVerifyExpiresAt: { type: Date, select: false },
  passwordChangedAt: { type: Date, select: false },
  failedLoginAttempts: { type: Number, default: 0, select: false },
  lockUntil: { type: Date, select: false },
}, { timestamps: true });

userSchema.pre('save', async function hashPassword(next) {
  // OTP-verified registration passes an already-bcrypt-hashed password;
  // never hash a hash (login would break).
  if (this.$locals && this.$locals.passwordPreHashed) return next();
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  return next();
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

// Admin = ADMIN role OR email listed in ADMIN_EMAILS (server env only).
function isAdminUser(user) {
  if (!user) return false;
  return user.role === 'ADMIN'
    || env.adminEmails.includes(String(user.email || '').trim().toLowerCase());
}

userSchema.methods.isAdmin = function isAdmin() {
  return isAdminUser(this);
};

userSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id.toString(),
    name: this.name,
    email: this.email,
    role: this.role,
    isAdmin: isAdminUser(this),
    isEmailVerified: this.isEmailVerified,
    profile: this.profile,
    createdAt: this.createdAt,
  };
};

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

module.exports = mongoose.model('User', userSchema);
module.exports.ROLES = ROLES;
module.exports.CAREER_ROLES = CAREER_ROLES;
module.exports.hashToken = hashToken;
module.exports.isAdminUser = isAdminUser;
