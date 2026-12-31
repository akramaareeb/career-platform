const express = require('express');
const ctrl = require('../controllers/adminController');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { validate } = require('../validators/authValidators');
const { isActiveSchema } = require('../validators/platformValidators');

const router = express.Router();
router.use(authenticate, requireAdmin);
router.get('/overview', ctrl.overview);
router.get('/users', ctrl.listUsers);
router.get('/jobs', ctrl.listJobs);
router.patch('/users/:id', validate(isActiveSchema), ctrl.updateUser);
router.patch('/jobs/:id', validate(isActiveSchema), ctrl.updateJob);

module.exports = router;
