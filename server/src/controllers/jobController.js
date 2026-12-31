const mongoose = require('mongoose');
const { Job, SavedJob, JobApplication } = require('../models/Job');
const { buildJobFilter, recommend } = require('../services/jobMatching');
const { ApiError, asyncHandler } = require('../utils/errors');
const { notify } = require('../services/notifications');

// Public visibility: approved AND not deactivated (older docs may lack isActive).
const PUBLIC_JOB = { status: 'approved', isActive: { $ne: false } };

// Public: approved jobs only. Empty list is honest - never invented listings.
const listJobs = asyncHandler(async (req, res) => {
  const { page, limit, ...query } = req.query;
  const filter = buildJobFilter(query);
  const [jobs, total] = await Promise.all([
    Job.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Job.countDocuments(filter),
  ]);
  let savedIds = [];
  res.json({
    success: true, jobs, total, page, limit,
    pages: Math.max(1, Math.ceil(total / limit)), savedIds,
    note: total === 0
      ? 'No employer-posted jobs are live here yet. Use the external portal search below - applications happen on those portals.'
      : undefined,
  });
});

const getJob = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(404, 'Job not found');
  const job = await Job.findOne({ _id: req.params.id, ...PUBLIC_JOB }).lean();
  if (!job) throw new ApiError(404, 'Job not found');
  res.json({ success: true, job });
});

const recommendations = asyncHandler(async (req, res) => {
  const jobs = await Job.find(PUBLIC_JOB).sort({ createdAt: -1 }).limit(200).lean();
  const profile = req.user.profile || {};
  const recs = recommend(jobs, profile).map(({ job, score, matchedSkills, reasons }) => ({
    job, score, matchedSkills, reasons,
  }));
  res.json({
    success: true, recommendations: recs,
    note: recs.length === 0
      ? 'No matching employer-posted jobs yet. Complete your profile and check external portals below.'
      : undefined,
  });
});

async function approvedJobOr404(id) {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, 'Job not found');
  const job = await Job.findOne({ _id: id, ...PUBLIC_JOB });
  if (!job) throw new ApiError(404, 'Job not found');
  return job;
}

const saveJob = asyncHandler(async (req, res) => {
  const job = await approvedJobOr404(req.params.id);
  await SavedJob.updateOne(
    { user: req.user._id, job: job._id },
    { $setOnInsert: { user: req.user._id, job: job._id } },
    { upsert: true },
  );
  res.json({ success: true, message: 'Job saved' });
});

const unsaveJob = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(404, 'Job not found');
  await SavedJob.deleteOne({ user: req.user._id, job: req.params.id });
  res.json({ success: true, message: 'Removed from saved jobs' });
});

const listSaved = asyncHandler(async (req, res) => {
  const saved = await SavedJob.find({ user: req.user._id }).sort({ createdAt: -1 })
    .populate({ path: 'job', match: PUBLIC_JOB }).lean();
  res.json({ success: true, saved: saved.filter((s) => s.job).map((s) => s.job) });
});

function cleanDates(body) {
  const out = { ...body };
  for (const key of ['appliedDate', 'followUpDate']) {
    if (!out[key]) delete out[key];
    else {
      const d = new Date(out[key]);
      if (Number.isNaN(d.getTime())) throw new ApiError(400, `Invalid ${key}`);
      out[key] = d;
    }
  }
  return out;
}

const listApplications = asyncHandler(async (req, res) => {
  const applications = await JobApplication.find({ user: req.user._id })
    .sort({ updatedAt: -1 }).lean();
  res.json({ success: true, applications });
});

const createApplication = asyncHandler(async (req, res) => {
  const { jobId, ...rest } = req.body;
  const data = cleanDates(rest);
  if (jobId) {
    const job = await approvedJobOr404(jobId);
    data.job = job._id;
    if (!data.company) data.company = job.company;
    if (!data.title) data.title = job.title;
    if (!data.jobUrl) data.jobUrl = job.applyUrl || '';
    if (!data.source) data.source = 'CareerStep';
  }
  if (!data.appliedDate && data.status !== 'Saved') data.appliedDate = new Date();
  const application = await JobApplication.create({ ...data, user: req.user._id });
  res.status(201).json({ success: true, application });
});

async function ownApplication(req) {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(404, 'Application not found');
  const app = await JobApplication.findOne({ _id: req.params.id, user: req.user._id });
  if (!app) throw new ApiError(404, 'Application not found');
  return app;
}

const updateApplication = asyncHandler(async (req, res) => {
  const app = await ownApplication(req);
  const { jobId, ...rest } = req.body;
  Object.assign(app, cleanDates(rest));
  await app.save();
  res.json({ success: true, application: app });
});

const updateStatus = asyncHandler(async (req, res) => {
  const app = await ownApplication(req);
  app.status = req.body.status;
  if (app.status !== 'Saved' && !app.appliedDate) app.appliedDate = new Date();
  await app.save();
  res.json({ success: true, application: app });
});

const deleteApplication = asyncHandler(async (req, res) => {
  const app = await ownApplication(req);
  await app.deleteOne();
  res.json({ success: true, message: 'Application removed from tracker' });
});

// POST /jobs/:id/apply { coverNote? } - apply to an employer-posted job on
// this platform. One application per user per job; employer is notified.
const applyJob = asyncHandler(async (req, res) => {
  const job = await approvedJobOr404(req.params.id);
  const existing = await JobApplication.findOne({ user: req.user._id, job: job._id }).lean();
  if (existing) throw new ApiError(409, 'You have already applied to this job');
  const application = await JobApplication.create({
    user: req.user._id,
    job: job._id,
    company: job.company,
    title: job.title,
    jobUrl: job.applyUrl || '',
    source: 'CareerStep',
    status: 'Applied',
    appliedDate: new Date(),
    coverNote: req.body.coverNote || '',
    employerDecision: 'pending',
  });
  if (job.postedBy && job.postedBy.toString() !== req.user._id.toString()) {
    await notify(job.postedBy, {
      type: 'application_received',
      title: `New application: ${job.title}`,
      message: `${req.user.name} applied to ${job.title} at ${job.company}.`,
      link: '/employer',
    });
  }
  res.status(201).json({ success: true, application });
});

module.exports = {
  listJobs, getJob, recommendations, saveJob, unsaveJob, listSaved,
  listApplications, createApplication, updateApplication, updateStatus, deleteApplication,
  applyJob,
};
