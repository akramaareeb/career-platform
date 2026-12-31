const mongoose = require('mongoose');
const { CAREER_ROLES } = require('./User');

const TEMPLATES = ['navy', 'teal', 'charcoal'];

const projectSchema = new mongoose.Schema({
  title: { type: String, trim: true, maxlength: 200, required: true },
  description: { type: String, trim: true, maxlength: 4000, default: '' },
  techStack: { type: [String], default: [] },
  liveUrl: { type: String, trim: true, maxlength: 300, default: '' },
  githubUrl: { type: String, trim: true, maxlength: 300, default: '' },
}, { _id: false });

const educationSchema = new mongoose.Schema({
  degree: { type: String, trim: true, maxlength: 250, required: true },
  institution: { type: String, trim: true, maxlength: 300, default: '' },
  year: { type: String, trim: true, maxlength: 20, default: '' },
  score: { type: String, trim: true, maxlength: 40, default: '' },
}, { _id: false });

const experienceSchema = new mongoose.Schema({
  title: { type: String, trim: true, maxlength: 250, required: true },
  company: { type: String, trim: true, maxlength: 300, default: '' },
  duration: { type: String, trim: true, maxlength: 120, default: '' },
  description: { type: String, trim: true, maxlength: 4000, default: '' },
}, { _id: false });

const resumeSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, trim: true, maxlength: 200, default: 'My Resume' },
  targetRole: { type: String, enum: [...CAREER_ROLES, ''], default: '' },
  template: { type: String, enum: TEMPLATES, default: 'navy' },
  personal: {
    fullName: { type: String, trim: true, maxlength: 120, default: '' },
    headline: { type: String, trim: true, maxlength: 250, default: '' },
    email: { type: String, trim: true, maxlength: 150, default: '' },
    phone: { type: String, trim: true, maxlength: 30, default: '' },
    location: { type: String, trim: true, maxlength: 120, default: '' },
    linkedin: { type: String, trim: true, maxlength: 300, default: '' },
    github: { type: String, trim: true, maxlength: 300, default: '' },
    portfolio: { type: String, trim: true, maxlength: 300, default: '' },
  },
  summary: { type: String, trim: true, maxlength: 4000, default: '' },
  skills: { type: [String], default: [] },
  education: { type: [educationSchema], default: [] },
  projects: { type: [projectSchema], default: [] },
  certifications: { type: [String], default: [] },
  experience: { type: [experienceSchema], default: [] },
  achievements: { type: [String], default: [] },
}, { timestamps: true });

resumeSchema.index({ user: 1, updatedAt: -1 });

module.exports = mongoose.model('Resume', resumeSchema);
module.exports.TEMPLATES = TEMPLATES;
