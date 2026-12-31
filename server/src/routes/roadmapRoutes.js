const express = require('express');
const ctrl = require('../controllers/roadmapController');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../validators/authValidators');
const { progressSchema } = require('../validators/roadmapValidators');

const router = express.Router();

// All roadmap endpoints are authenticated; progress belongs to req.user.
router.use(authenticate);
router.get('/', ctrl.listRoadmaps);
router.get('/:role', ctrl.getRoadmapForUser);
router.put('/:role/progress', validate(progressSchema), ctrl.updateProgress);

module.exports = router;
