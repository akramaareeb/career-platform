const mongoose = require('mongoose');
const Resume = require('../models/Resume');
const { analyze } = require('../services/resumeAnalysis');
const { isAiConfigured, improveText } = require('../services/aiService');
const { ApiError, asyncHandler } = require('../utils/errors');
const { analyzeResumeFile } = require('../services/resumeFileAnalysis');
const { CAREER_ROLES } = require('../models/User');

const MAX_RESUMES = 20;

async function ownResume(req) {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(404, 'Resume not found');
  const resume = await Resume.findOne({ _id: req.params.id, user: req.user._id });
  if (!resume) throw new ApiError(404, 'Resume not found');
  return resume;
}

const list = asyncHandler(async (req, res) => {
  const resumes = await Resume.find({ user: req.user._id }).sort({ updatedAt: -1 });
  res.json({ success: true, resumes, aiConfigured: isAiConfigured() });
});

const create = asyncHandler(async (req, res) => {
  const count = await Resume.countDocuments({ user: req.user._id });
  if (count >= MAX_RESUMES) throw new ApiError(400, `You can save up to ${MAX_RESUMES} resume versions`);
  const resume = await Resume.create({ ...req.body, user: req.user._id });
  res.status(201).json({ success: true, resume });
});

const getOne = asyncHandler(async (req, res) => {
  res.json({ success: true, resume: await ownResume(req) });
});

const update = asyncHandler(async (req, res) => {
  const resume = await ownResume(req);
  Object.assign(resume, req.body);
  await resume.save();
  res.json({ success: true, resume });
});

const duplicate = asyncHandler(async (req, res) => {
  const source = await ownResume(req);
  const count = await Resume.countDocuments({ user: req.user._id });
  if (count >= MAX_RESUMES) throw new ApiError(400, `You can save up to ${MAX_RESUMES} resume versions`);
  const data = source.toObject();
  delete data._id; delete data.createdAt; delete data.updatedAt; delete data.__v;
  data.title = `${data.title} (copy)`.slice(0, 120);
  const resume = await Resume.create(data);
  res.status(201).json({ success: true, resume });
});

const remove = asyncHandler(async (req, res) => {
  const resume = await ownResume(req);
  await resume.deleteOne();
  res.json({ success: true, message: 'Resume deleted' });
});

const analyzeResume = asyncHandler(async (req, res) => {
  const { resumeId, resumeText, jobDescription, targetRole } = req.body;
  let resume = null;
  if (resumeId) {
    if (!mongoose.isValidObjectId(resumeId)) throw new ApiError(404, 'Resume not found');
    resume = await Resume.findOne({ _id: resumeId, user: req.user._id });
    if (!resume) throw new ApiError(404, 'Resume not found');
  }
  if (!resume && !resumeText.trim()) throw new ApiError(400, 'Pick a saved resume or paste your resume text');
  res.json({
    success: true,
    analysis: analyze({ resume, resumeText, jobDescription, targetRole }),
    aiConfigured: isAiConfigured(),
  });
});

const aiImprove = asyncHandler(async (req, res) => {
  if (!isAiConfigured()) {
    return res.status(503).json({
      success: false, aiConfigured: false,
      message: 'AI improvement is not configured yet. Rule-based analysis above still works. Add a free AI provider key on the server to enable this.',
    });
  }
  const result = await improveText(req.body);
  return res.json({ success: true, aiConfigured: true, improved: result.improved });
});

// POST /resumes/analyze-file — the resume file itself is sent and read in
// memory on the server, never stored. Response carries the analysis and
// the parsed structured resume only; raw extracted text is never returned.
const analyzeFile = asyncHandler(async (req, res) => {
  const jobDescription = String(req.body?.jobDescription || '').slice(0, 30000);
  const targetRole = CAREER_ROLES.includes(req.body?.targetRole) ? req.body.targetRole : '';
  try {
    const result = await analyzeResumeFile(req.file, { jobDescription, targetRole });
    return res.json({ success: true, ...result, aiConfigured: isAiConfigured() });
  } catch (e) {
    throw new ApiError(e.status || 422, e.message);
  }
});

module.exports = {
  list, create, getOne, update, duplicate, remove, analyzeResume, aiImprove, analyzeFile,
};
