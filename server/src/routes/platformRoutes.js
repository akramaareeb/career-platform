const express = require('express');
const rateLimit = require('express-rate-limit');
const ctrl = require('../controllers/platformController');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../validators/authValidators');
const v = require('../validators/platformValidators');

const router = express.Router();
router.use(authenticate);

// Sensible per-IP limits on write-heavy / provider-backed endpoints.
const mockLimit = rateLimit({
  windowMs: 15 * 60 * 1000, max: 120, standardHeaders: true, legacyHeaders: false,
  message: { success: false, message: 'Too many mock interview requests. Please wait a few minutes.' },
});
const mentorChatLimit = rateLimit({
  windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false,
  message: { success: false, message: 'Too many mentor messages. Please wait a few minutes.' },
});
const assessmentLimit = rateLimit({
  windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false,
  message: { success: false, message: 'Too many assessment submissions. Please wait a few minutes.' },
});

router.get('/interview/questions', ctrl.listInterviewQuestions);
router.post('/interview/practiced', validate(v.practicedSchema), ctrl.setPracticed);
router.post('/mock/start', mockLimit, validate(v.mockStartSchema), ctrl.startMock);
router.post('/mock/:id/answer', mockLimit, validate(v.mockAnswerSchema), ctrl.answerMock);
router.get('/mentor', ctrl.getMentor);
router.post('/mentor/chat', mentorChatLimit, validate(v.mentorChatSchema), ctrl.mentorChatHandler);
router.get('/readiness', ctrl.getReadiness);
router.get('/challenge', ctrl.getChallenge);
router.post('/challenge/start', validate(v.challengeStartSchema), ctrl.startChallenge);
router.post('/challenge/toggle', validate(v.challengeToggleSchema), ctrl.toggleChallenge);
router.get('/assessments', ctrl.listAssessments);
router.get('/assessments/:skill', ctrl.getAssessment);
router.post('/assessments/:skill/submit', assessmentLimit, validate(v.assessmentSubmitSchema), ctrl.submitAssessment);

module.exports = router;
