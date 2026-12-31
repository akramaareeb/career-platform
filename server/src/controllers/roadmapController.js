const RoadmapProgress = require('../models/RoadmapProgress');
const {
  LEVELS, LEVEL_GUIDANCE, getRoadmap, listRoadmapSummaries,
  validateCompletedTopicIds, calculatePercent, normalizeSkills, tailorRoadmap,
} = require('../services/roadmaps');
const { ApiError, asyncHandler } = require('../utils/errors');

function progressPayload(role, saved) {
  // Drop any stale ids if the curriculum ever changes.
  const completedTopicIds = saved
    ? validateCompletedTopicIds(role, saved.completedTopicIds).cleaned
    : [];
  return {
    saved: Boolean(saved),
    role,
    level: saved ? saved.level : 'fresher',
    knownSkills: saved ? saved.knownSkills : [],
    completedTopicIds,
    ...calculatePercent(role, completedTopicIds),
    updatedAt: saved ? saved.updatedAt : null,
  };
}

// GET /api/v1/roadmap - all roles plus the user's saved progress summary.
const listRoadmaps = asyncHandler(async (req, res) => {
  const saved = await RoadmapProgress.find({ user: req.user._id }).lean();
  const byRole = new Map(saved.map((doc) => [doc.role, doc]));
  const roles = listRoadmapSummaries().map((summary) => ({
    ...summary,
    progress: byRole.has(summary.role) ? progressPayload(summary.role, byRole.get(summary.role)) : null,
  }));
  res.json({
    success: true,
    levels: LEVELS,
    roles,
    progress: saved.map((doc) => progressPayload(doc.role, doc)),
  });
});

function parseKnownSkillsQuery(value) {
  if (value === undefined) return null; // not provided
  const parts = (Array.isArray(value) ? value : [value])
    .flatMap((item) => String(item).split(','));
  return normalizeSkills(parts);
}

// GET /api/v1/roadmap/:role?level=student|fresher&knownSkills=HTML,CSS
// Query values tailor the view (maybeKnown flags); they never complete
// topics and are not saved until the user saves progress.
const getRoadmapForUser = asyncHandler(async (req, res) => {
  const roadmap = getRoadmap(req.params.role);
  if (!roadmap) throw new ApiError(404, 'Roadmap not found for this role');

  if (req.query.level !== undefined && !LEVELS.includes(req.query.level)) {
    throw new ApiError(400, 'Level must be student or fresher');
  }
  const saved = await RoadmapProgress.findOne({ user: req.user._id, role: roadmap.role }).lean();
  const level = req.query.level || (saved ? saved.level : 'fresher');
  const queriedSkills = parseKnownSkillsQuery(req.query.knownSkills);
  const knownSkills = queriedSkills !== null ? queriedSkills : (saved ? saved.knownSkills : []);

  res.json({
    success: true,
    roadmap: tailorRoadmap(roadmap, knownSkills),
    progress: progressPayload(roadmap.role, saved),
    level,
    levelGuidance: LEVEL_GUIDANCE[level],
    knownSkills,
  });
});

// PUT /api/v1/roadmap/:role/progress { level, knownSkills, completedTopicIds }
const updateProgress = asyncHandler(async (req, res) => {
  const roadmap = getRoadmap(req.params.role);
  if (!roadmap) throw new ApiError(404, 'Roadmap not found for this role');

  const { valid, cleaned, invalid } = validateCompletedTopicIds(roadmap.role, req.body.completedTopicIds);
  if (!valid) {
    throw new ApiError(400, `Unknown topic id(s) for ${roadmap.role}: ${invalid.join(', ')}`);
  }

  const saved = await RoadmapProgress.findOneAndUpdate(
    { user: req.user._id, role: roadmap.role },
    {
      $set: {
        level: req.body.level,
        knownSkills: normalizeSkills(req.body.knownSkills),
        completedTopicIds: cleaned,
      },
      $setOnInsert: { user: req.user._id, role: roadmap.role },
    },
    { upsert: true, new: true, runValidators: true },
  ).lean();

  res.json({
    success: true,
    message: 'Roadmap progress saved',
    progress: progressPayload(roadmap.role, saved),
  });
});

module.exports = { listRoadmaps, getRoadmapForUser, updateProgress, progressPayload };
