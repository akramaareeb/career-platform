const mongoose = require('mongoose');
const User = require('../models/User');
const { isAdminUser } = require('../models/User');
const { Job, JobApplication } = require('../models/Job');
const { ApiError, asyncHandler } = require('../utils/errors');

// Admin area: ADMIN role or email in ADMIN_EMAILS (enforced in routes).

// GET /admin/overview
const overview = asyncHandler(async (req, res) => {
  const [users, employers, jobs, applications] = await Promise.all([
    User.countDocuments({}),
    User.countDocuments({ role: 'EMPLOYER' }),
    Job.countDocuments({}),
    JobApplication.countDocuments({}),
  ]);
  res.json({ success: true, users, employers, jobs, applications });
});

// GET /admin/users - safe fields only, never password/session data.
const listUsers = asyncHandler(async (req, res) => {
  const users = await User.find({})
    .sort({ createdAt: -1 }).limit(200)
    .select('name email role isActive isEmailVerified profile.preferredRole createdAt')
    .lean();
  res.json({
    success: true,
    users: users.map((user) => ({ ...user, isAdmin: isAdminUser(user) })),
  });
});

// GET /admin/jobs - all jobs including inactive/pending.
const listJobs = asyncHandler(async (req, res) => {
  const jobs = await Job.find({}).sort({ createdAt: -1 }).limit(200).lean();
  res.json({ success: true, jobs });
});

// PATCH /admin/users/:id { isActive } - an admin cannot deactivate themselves.
const updateUser = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(404, 'User not found');
  if (req.params.id === req.user._id.toString() && req.body.isActive === false) {
    throw new ApiError(400, 'You cannot deactivate your own account');
  }
  const user = await User.findByIdAndUpdate(
    req.params.id,
    { $set: { isActive: req.body.isActive } },
    { new: true },
  ).select('name email role isActive isEmailVerified createdAt').lean();
  if (!user) throw new ApiError(404, 'User not found');
  res.json({ success: true, user: { ...user, isAdmin: isAdminUser(user) } });
});

// PATCH /admin/jobs/:id { isActive }
const updateJob = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(404, 'Job not found');
  const job = await Job.findByIdAndUpdate(
    req.params.id,
    { $set: { isActive: req.body.isActive } },
    { new: true },
  ).lean();
  if (!job) throw new ApiError(404, 'Job not found');
  res.json({ success: true, job });
});

module.exports = { overview, listUsers, listJobs, updateUser, updateJob };
