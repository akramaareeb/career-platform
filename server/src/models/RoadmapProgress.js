const mongoose = require('mongoose');
const { CAREER_ROLES } = require('./User');
const { LEVELS } = require('../services/roadmaps');

// One saved roadmap per user + role. Ownership is always req.user - the
// client never sends a user id.
const roadmapProgressSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  role: { type: String, enum: CAREER_ROLES, required: true },
  level: { type: String, enum: LEVELS, default: 'fresher' },
  knownSkills: { type: [String], default: [] },
  completedTopicIds: { type: [String], default: [] },
}, { timestamps: true });

roadmapProgressSchema.index({ user: 1, role: 1 }, { unique: true });

module.exports = mongoose.model('RoadmapProgress', roadmapProgressSchema);
