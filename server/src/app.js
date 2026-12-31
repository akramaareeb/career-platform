const express = require('express');
const path = require('path');
const fs = require('fs');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const { env } = require('./config/env');
const { sanitize } = require('./middleware/sanitize');
const { csrfProtection } = require('./middleware/csrf');
const authRoutes = require('./routes/authRoutes');
const profileRoutes = require('./routes/profileRoutes');
const resumeRoutes = require('./routes/resumeRoutes');
const jobRoutes = require('./routes/jobRoutes');
const roadmapRoutes = require('./routes/roadmapRoutes');
const platformRoutes = require('./routes/platformRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const employerRoutes = require('./routes/employerRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();
app.disable('x-powered-by');
if (env.isProd) app.set('trust proxy', 1);

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'blob:'],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
      scriptSrc: ["'self'"],
      connectSrc: ["'self'"],
      frameSrc: ["'self'", 'blob:'],
      workerSrc: ["'self'", 'blob:'],
    },
  },
}));
app.use(cors((req, callback) => {
  const origin = req.headers.origin;
  // Same-origin production (client served by this server, e.g. Render):
  // the browser Origin host equals our own Host, so allow it without
  // needing the deploy URL listed in CLIENT_URLS.
  let sameOrigin = false;
  try { sameOrigin = !!origin && new URL(origin).host === req.headers.host; } catch { sameOrigin = false; }
  const allowed = !origin || sameOrigin || env.clientUrls.includes(origin)
    || (!env.isProd && /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin));
  callback(allowed ? null : new Error('Not allowed by CORS'), { origin: allowed, credentials: true });
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use(cookieParser());
app.use(sanitize);
app.use(csrfProtection);
app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000, max: 600, standardHeaders: true, legacyHeaders: false,
}));

app.get('/api/v1/health', (req, res) => {
  res.json({ success: true, status: 'ok', phase: '1-8', time: new Date().toISOString() });
});
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/profile', profileRoutes);
app.use('/api/v1/resumes', resumeRoutes);
app.use('/api/v1/jobs', jobRoutes);
app.use('/api/v1/roadmap', roadmapRoutes);
app.use('/api/v1/platform', platformRoutes);
app.use('/api/v1/notifications', notificationRoutes);
app.use('/api/v1/employer', employerRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api', (req, res) => res.status(404).json({ success: false, message: 'Not found' }));

// Production: serve the built React client (single free Render service).
const clientDist = path.join(__dirname, '..', '..', 'client', 'dist');
if (env.isProd && fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res) => {
    if (path.extname(req.path)) return res.status(404).json({ success: false, message: 'Not found' });
    return res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// Central error handler: never leak internals in production.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status = err.status || (err.message === 'Not allowed by CORS' ? 403 : 500);
  if (status >= 500) console.error(err);
  res.status(status).json({
    success: false,
    message: status >= 500 && env.isProd ? 'Something went wrong. Please try again.' : err.message,
  });
});

module.exports = app;
