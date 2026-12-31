const mongoose = require('mongoose');
const { CAREER_ROLES } = require('./User');

const WORK_MODES = ['remote', 'hybrid', 'onsite'];
const EXPERIENCE_LEVELS = ['fresher', '0-1 years', '1-2 years', '2+ years'];
const JOB_STATUSES = ['pending', 'approved', 'rejected'];
const JOB_SOURCES = ['employer', 'external'];

// Only employer-posted (Phase 8) or verified external jobs ever enter this
// collection. Nothing is seeded in production; public API shows approved only.
const jobSchema = new mongoose.Schema({
  company: { type: String, trim: true, maxlength: 150, required: true },
  title: { type: String, trim: true, maxlength: 150, required: true },
  role: { type: String, enum: [...CAREER_ROLES, ''], default: '' },
  skills: { type: [String], default: [] },
  location: { type: String, trim: true, maxlength: 150, default: '' },
  workMode: { type: String, enum: [...WORK_MODES, ''], default: '' },
  experienceLevel: { type: String, enum: [...EXPERIENCE_LEVELS, ''], default: 'fresher' },
  salary: { type: String, trim: true, maxlength: 100, default: '' },
  description: { type: String, trim: true, maxlength: 8000, default: '' },
  applyUrl: { type: String, trim: true, maxlength: 500, default: '' },
  source: { type: String, enum: JOB_SOURCES, default: 'employer' },
  status: { type: String, enum: JOB_STATUSES, default: 'pending', index: true },
  postedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  // Employer company profile this job was posted under (company string above
  // stays the display name so public listings need no populate).
  companyProfile: { type: mongoose.Schema.Types.ObjectId, ref: 'Company' },
  // Inactive jobs are hidden from every public listing and cannot be applied to.
  isActive: { type: Boolean, default: true, index: true },
  applicationDeadline: { type: Date },
}, { timestamps: true });

jobSchema.index({ status: 1, createdAt: -1 });
jobSchema.index({ status: 1, role: 1, workMode: 1 });
jobSchema.index({ skills: 1 });

const Job = mongoose.model('Job', jobSchema);

const savedJobSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  job: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', required: true },
}, { timestamps: true });
savedJobSchema.index({ user: 1, job: 1 }, { unique: true });
const SavedJob = mongoose.model('SavedJob', savedJobSchema);

const APPLICATION_STATUSES = [
  'Saved', 'Applied', 'Assessment', 'Interview Scheduled',
  'Rejected', 'Selected', 'Offer Received',
];

const jobApplicationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  job: { type: mongoose.Schema.Types.ObjectId, ref: 'Job' },
  company: { type: String, trim: true, maxlength: 150, required: true },
  title: { type: String, trim: true, maxlength: 150, required: true },
  jobUrl: { type: String, trim: true, maxlength: 500, default: '' },
  source: { type: String, trim: true, maxlength: 80, default: '' },
  status: { type: String, enum: APPLICATION_STATUSES, default: 'Applied', index: true },
  appliedDate: { type: Date },
  followUpDate: { type: Date },
  notes: { type: String, trim: true, maxlength: 2000, default: '' },
  // Set when the user applies through this platform (POST /jobs/:id/apply).
  coverNote: { type: String, trim: true, maxlength: 2000, default: '' },
  employerDecision: {
    type: String, enum: ['', 'pending', 'shortlisted', 'rejected'], default: '',
  },
}, { timestamps: true });
jobApplicationSchema.index({ user: 1, status: 1, updatedAt: -1 });
jobApplicationSchema.index({ user: 1, job: 1 });
const JobApplication = mongoose.model('JobApplication', jobApplicationSchema);

module.exports = {
  Job, SavedJob, JobApplication,
  WORK_MODES, EXPERIENCE_LEVELS, JOB_STATUSES, JOB_SOURCES, APPLICATION_STATUSES,
};
