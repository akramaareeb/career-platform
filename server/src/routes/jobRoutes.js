const express = require('express');
const ctrl = require('../controllers/jobController');
const { authenticate, authorize } = require('../middleware/auth');
const { applyJobSchema } = require('../validators/platformValidators');
const { validate } = require('../validators/authValidators');
const v = require('../validators/jobValidators');

const router = express.Router();

// Public approved-jobs listing (query validated manually: validate() is body-based)
router.get('/', (req, res, next) => {
  const parsed = v.jobQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ success: false, message: 'Invalid search filters' });
  }
  req.query = parsed.data;
  return next();
}, ctrl.listJobs);

router.use(authenticate);
router.get('/recommendations', ctrl.recommendations);
router.get('/saved', ctrl.listSaved);
router.get('/applications', ctrl.listApplications);
router.post('/applications', validate(v.applicationSchema), ctrl.createApplication);
router.put('/applications/:id', validate(v.applicationSchema), ctrl.updateApplication);
router.patch('/applications/:id/status', validate(v.statusSchema), ctrl.updateStatus);
router.delete('/applications/:id', ctrl.deleteApplication);
router.post('/:id/apply', authorize('USER'), validate(applyJobSchema), ctrl.applyJob);
router.post('/:id/save', ctrl.saveJob);
router.delete('/:id/save', ctrl.unsaveJob);
router.get('/:id', ctrl.getJob);

module.exports = router;
