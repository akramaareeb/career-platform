const { Notification } = require('../models/Platform');

// Create a notification for a user. Duplicate dedupeKey (same user) is a
// silent no-op so reminder creation can be safely repeated.
async function notify(userId, { type = 'general', title, message = '', link = '', dedupeKey } = {}) {
  if (!userId || !title) return null;
  try {
    return await Notification.create({
      user: userId, type, title, message, link,
      ...(dedupeKey ? { dedupeKey } : {}),
    });
  } catch (err) {
    if (err && err.code === 11000) return null; // deduped
    throw err;
  }
}

module.exports = { notify };
