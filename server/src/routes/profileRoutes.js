const express = require('express');
const ctrl = require('../controllers/profileController');
const { authenticate } = require('../middleware/auth');
const v = require('../validators/authValidators');
const { changePasswordSchema } = require('../validators/platformValidators');

const router = express.Router();
router.use(authenticate);
router.get('/', ctrl.getProfile);
router.put('/', v.validate(v.profileSchema), ctrl.saveProfile);
router.post('/onboarding', v.validate(v.profileSchema), ctrl.saveProfile);
router.post('/change-password', v.validate(changePasswordSchema), ctrl.changePassword);

module.exports = router;
