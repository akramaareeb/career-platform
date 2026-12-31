const { z } = require('zod');
const { LEVELS } = require('../services/roadmaps');

// Strict: a client can never inject `user` or any other field - ownership
// always comes from the authenticated session.
const progressSchema = z.object({
  level: z.enum(LEVELS).optional().default('fresher'),
  knownSkills: z.array(z.string().trim().min(1).max(50)).max(50).optional().default([]),
  completedTopicIds: z.array(z.string().trim().min(1).max(80)).max(200).optional().default([]),
}).strict();

module.exports = { progressSchema };
