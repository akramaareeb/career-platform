const User = require('../models/User');
const { ApiError, asyncHandler } = require('../utils/errors');

const getProfile = asyncHandler(async (req, res) => {
  res.json({ success: true, user: req.user.toSafeJSON() });
});

// Onboarding + profile save (manual form). Never invents qualifications:
// only stores exactly what the user typed.
const saveProfile = asyncHandler(async (req, res) => {
  const { name, ...profile } = req.body;
  if (name) req.user.name = name;
  req.user.profile = {
    ...req.user.profile.toObject(),
    ...profile,
    onboardingCompleted: true,
  };
  await req.user.save();
  res.json({ success: true, user: req.user.toSafeJSON() });
});

// POST /profile/change-password { currentPassword, newPassword }
// Verifies the current password, saves the new one (bcrypt via model hook),
// and revokes every other session, keeping the current one if present.
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+password +refreshSessions');
  if (!user) throw new ApiError(401, 'Authentication required');
  const matches = await user.comparePassword(currentPassword);
  if (!matches) throw new ApiError(400, 'Current password is incorrect');
  if (currentPassword === newPassword) {
    throw new ApiError(400, 'New password must be different from the current password');
  }
  user.password = newPassword;
  user.passwordChangedAt = new Date();
  user.refreshSessions = req.sessionId
    ? user.refreshSessions.filter((session) => session.sid === req.sessionId)
    : [];
  await user.save();
  res.json({
    success: true,
    message: 'Password changed. Other devices have been signed out.',
  });
});

module.exports = { getProfile, saveProfile, changePassword };
