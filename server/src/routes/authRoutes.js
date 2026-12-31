const express = require('express');
const rateLimit = require('express-rate-limit');
const ctrl = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const v = require('../validators/authValidators');

const router = express.Router();
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please try again later.' },
});

const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please try again later.' },
});

router.post('/register', authLimiter, v.validate(v.registerSchema), ctrl.register);
router.post('/register/verify', otpLimiter, v.validate(v.verifyOtpSchema), ctrl.verifyRegistration);
router.post('/register/resend', otpLimiter, v.validate(v.resendOtpSchema), ctrl.resendRegistrationOtp);
router.post('/login', authLimiter, v.validate(v.loginSchema), ctrl.login);
router.post('/refresh', ctrl.refresh);
router.post('/logout', authenticate, ctrl.logout);
router.get('/me', authenticate, ctrl.me);
router.post('/forgot-password', authLimiter, v.validate(v.forgotSchema), ctrl.forgotPassword);
router.post('/reset-password', authLimiter, v.validate(v.resetSchema), ctrl.resetPassword);
router.post('/verify-email', ctrl.verifyEmail);

module.exports = router;
