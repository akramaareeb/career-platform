const mongoose = require('mongoose');

// A registration waiting for email-OTP verification. No User account and no
// session exist until the correct code is entered. The password is stored
// only as a bcrypt hash and the OTP only as an HMAC hash. The record is
// auto-deleted by the TTL index on `expiresAt`.
const pendingRegistrationSchema = new mongoose.Schema({
  name: { type: String, trim: true, maxlength: 80, required: true },
  email: {
    type: String, trim: true, lowercase: true, required: true, unique: true, index: true,
    match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Invalid email'],
  },
  // bcrypt hash of the chosen password (hashed before it is stored here).
  passwordHash: { type: String, required: true, select: false },
  // Self-registration can never create an ADMIN.
  role: { type: String, enum: ['USER', 'EMPLOYER'], default: 'USER' },
  otpHash: { type: String, required: true, select: false },
  otpExpiresAt: { type: Date, required: true },
  attempts: { type: Number, default: 0 },
  resendCount: { type: Number, default: 0 },
  lastSentAt: { type: Date, default: Date.now },
  // TTL cleanup for abandoned pending registrations.
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
}, { timestamps: true });

module.exports = mongoose.model('PendingRegistration', pendingRegistrationSchema);
