const mongoose = require('mongoose');
const { Job, JobApplication } = require('../models/Job');
const { Company } = require('../models/Platform');
const { notify } = require('../services/notifications');
const { ApiError, asyncHandler } = require('../utils/errors');

// Employer area (EMPLOYER or ADMIN, enforced in routes). Everything is
// scoped to req.user: own company, own jobs, applications to own jobs.

// GET /employer/company
const getCompany = asyncHandler(async (req, res) => {
  const company = await Company.findOne({ owner: req.user._id }).lean();
  res.json({ success: true, company: company || null });
});

// PUT /employer/company - create or update the company profile.
const saveCompany = asyncHandler(async (req, res) => {
  const company = await Company.findOneAndUpdate(
    { owner: req.user._id },
    { $set: req.body, $setOnInsert: { owner: req.user._id } },
    { upsert: true, new: true, runValidators: true },
  ).lean();
  res.json({ success: true, company });
});

// GET /employer/jobs - own jobs, including inactive ones.
const listEmployerJobs = asyncHandler(async (req, res) => {
  const jobs = await Job.find({ postedBy: req.user._id }).sort({ createdAt: -1 }).lean();
  res.json({ success: true, jobs });
});

// POST /employer/jobs - requires a company profile first. Jobs go live
// immediately (status approved, isActive true); admins can deactivate.
const createEmployerJob = asyncHandler(async (req, res) => {
  const company = await Company.findOne({ owner: req.user._id }).lean();
  if (!company) {
    throw new ApiError(400, 'Create your company profile before posting a job');
  }
  const { applicationDeadline, ...rest } = req.body;
  const data = {
    ...rest,
    company: company.name,
    companyProfile: company._id,
    postedBy: req.user._id,
    source: 'employer',
    status: 'approved',
    isActive: true,
  };
  if (applicationDeadline) {
    const deadline = new Date(applicationDeadline);
    if (Number.isNaN(deadline.getTime())) throw new ApiError(400, 'Invalid application deadline');
    data.applicationDeadline = deadline;
  }
  const job = await Job.create(data);
  res.status(201).json({ success: true, job });
});

// PATCH /employer/jobs/:id { isActive } - own jobs only.
const updateEmployerJob = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(404, 'Job not found');
  const job = await Job.findOneAndUpdate(
    { _id: req.params.id, postedBy: req.user._id },
    { $set: { isActive: req.body.isActive } },
    { new: true },
  ).lean();
  if (!job) throw new ApiError(404, 'Job not found');
  res.json({ success: true, job });
});

// GET /employer/applications - applications to own jobs, with applicant basics.
const listEmployerApplications = asyncHandler(async (req, res) => {
  const ownJobIds = await Job.find({ postedBy: req.user._id }).distinct('_id');
  const applications = await JobApplication.find({ job: { $in: ownJobIds } })
    .sort({ createdAt: -1 })
    .populate({ path: 'user', select: 'name email profile.skills profile.preferredRole' })
    .populate({ path: 'job', select: 'title company' })
    .lean();
  res.json({
    success: true,
    applications: applications.map((app) => ({
      ...app,
      applicant: app.user || null,
      jobTitle: app.job ? app.job.title : app.title,
    })),
  });
});

// PATCH /employer/applications/:id { decision: 'shortlisted' | 'rejected' }
const decideApplication = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(404, 'Application not found');
  const application = await JobApplication.findById(req.params.id);
  if (!application || !application.job) throw new ApiError(404, 'Application not found');
  const job = await Job.findOne({ _id: application.job, postedBy: req.user._id }).lean();
  if (!job) throw new ApiError(404, 'Application not found');
  const { decision } = req.body;
  application.employerDecision = decision;
  application.status = decision === 'shortlisted' ? 'Interview Scheduled' : 'Rejected';
  await application.save();
  await notify(application.user, {
    type: 'application_decision',
    title: decision === 'shortlisted'
      ? `Shortlisted: ${job.title} at ${job.company}`
      : `Application update: ${job.title} at ${job.company}`,
    message: decision === 'shortlisted'
      ? 'The employer shortlisted your application. Watch your email for interview details.'
      : 'The employer did not move forward with your application this time. Keep applying to matching roles.',
    link: '/jobs',
  });
  res.json({ success: true, application });
});

module.exports = {
  getCompany, saveCompany, listEmployerJobs, createEmployerJob,
  updateEmployerJob, listEmployerApplications, decideApplication,
};
