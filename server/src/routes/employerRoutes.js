const express = require('express');
const rateLimit = require('express-rate-limit');
const ctrl = require('../controllers/employerController');
const { authenticate, requireEmployer } = require('../middleware/auth');
const { validate } = require('../validators/authValidators');
const v = require('../validators/platformValidators');

const router = express.Router();
router.use(authenticate, requireEmployer);

const jobPostLimit = rateLimit({
  windowMs: 60 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false,
  message: { success: false, message: 'Job posting limit reached for this hour. Please try again later.' },
});

router.get('/company', ctrl.getCompany);
router.put('/company', validate(v.companySchema), ctrl.saveCompany);
router.get('/jobs', ctrl.listEmployerJobs);
router.post('/jobs', jobPostLimit, validate(v.employerJobSchema), ctrl.createEmployerJob);
router.patch('/jobs/:id', validate(v.isActiveSchema), ctrl.updateEmployerJob);
router.get('/applications', ctrl.listEmployerApplications);
router.patch('/applications/:id', validate(v.employerDecisionSchema), ctrl.decideApplication);

module.exports = router;
