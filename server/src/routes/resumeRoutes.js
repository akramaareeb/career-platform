const express = require('express');
const multer = require('multer');
const rateLimit = require('express-rate-limit');
const ctrl = require('../controllers/resumeController');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../validators/authValidators');
const v = require('../validators/resumeValidators');
const { MAX_FILE_BYTES, detectFileType } = require('../services/resumeExtract');

// Resume upload for text extraction: memory only, never written to disk.
const uploadResume = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 1 },
  fileFilter(req, file, cb) {
    const detected = detectFileType(file.originalname, file.mimetype);
    if (detected.error) {
      const err = new Error(detected.error);
      err.status = 400;
      return cb(err);
    }
    return cb(null, true);
  },
});

function handleUpload(req, res, next) {
  uploadResume.single('file')(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({
        success: false,
        message: 'This file is too large. Please upload a file smaller than 5 MB.',
      });
    }
    // Never show raw multipart/parser errors to the user.
    const message = /boundary|multipart|unexpected/i.test(err.message || '')
      ? 'The file could not be uploaded. Please refresh the page and try again.'
      : err.message;
    return res.status(err.status || 400).json({ success: false, message });
  });
}

const extractLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false,
  message: { success: false, message: 'Too many uploads. Please wait a few minutes and try again.' },
});

const router = express.Router();
router.use(authenticate);
router.get('/', ctrl.list);
router.post('/', validate(v.resumeSchema), ctrl.create);
router.post('/analyze', validate(v.analyzeSchema), ctrl.analyzeResume);
router.post('/analyze-file', extractLimiter, handleUpload, ctrl.analyzeFile);
router.post('/ai-improve', validate(v.aiImproveSchema), ctrl.aiImprove);
router.get('/:id', ctrl.getOne);
router.put('/:id', validate(v.resumeSchema), ctrl.update);
router.post('/:id/duplicate', ctrl.duplicate);
router.delete('/:id', ctrl.remove);

module.exports = router;
