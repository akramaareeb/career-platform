require('dotenv').config();

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT || 5000),
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/career_platform',
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || '',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || '',
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  // Public site URL for email links (password reset / verification).
  // On Render, RENDER_EXTERNAL_URL is set automatically, so reset links
  // point at the live site even when CLIENT_URLS was left empty.
  clientUrls: (process.env.CLIENT_URLS || process.env.RENDER_EXTERNAL_URL || 'http://localhost:5173')
    .split(',').map((s) => s.trim()).filter(Boolean),
  brevoApiKey: process.env.BREVO_API_KEY || '',
  mailFrom: process.env.MAIL_FROM || '',
  // Comma-separated emails that get admin access even with role USER.
  adminEmails: (process.env.ADMIN_EMAILS || '')
    .split(',').map((e) => e.trim().toLowerCase()).filter(Boolean),
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
  groqApiKey: process.env.GROQ_API_KEY || '',
  groqModel: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
  aiApiKey: process.env.AI_API_KEY || '',
  aiProvider: process.env.AI_PROVIDER || '',
  aiBaseUrl: process.env.AI_BASE_URL || '',
  aiModel: process.env.AI_MODEL || '',
};

function validateEnv() {
  const problems = [];
  if (env.jwtAccessSecret.length < 32) problems.push('JWT_ACCESS_SECRET must be at least 32 characters');
  if (env.jwtRefreshSecret.length < 32) problems.push('JWT_REFRESH_SECRET must be at least 32 characters');
  if (env.jwtAccessSecret && env.jwtAccessSecret === env.jwtRefreshSecret) {
    problems.push('JWT access and refresh secrets must be different');
  }
  if (env.isProd && !process.env.MONGODB_URI) problems.push('MONGODB_URI is required in production');
  if (problems.length) throw new Error(`Invalid environment:\n- ${problems.join('\n- ')}`);
}

module.exports = { env, validateEnv };
