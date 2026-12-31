const mongoose = require('mongoose');
const { Notification } = require('../models/Platform');
const { ApiError, asyncHandler } = require('../utils/errors');

// GET /notifications - latest 50 + total unread count.
const listNotifications = asyncHandler(async (req, res) => {
  const [notifications, unread] = await Promise.all([
    Notification.find({ user: req.user._id })
      .sort({ createdAt: -1 }).limit(50)
      .select('_id type title message link isRead createdAt').lean(),
    Notification.countDocuments({ user: req.user._id, isRead: false }),
  ]);
  res.json({ success: true, notifications, unread });
});

// POST /notifications/read-all
const readAll = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    { user: req.user._id, isRead: false },
    { $set: { isRead: true } },
  );
  res.json({ success: true, unread: 0 });
});

// PATCH /notifications/:id/read
const readOne = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(404, 'Notification not found');
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { $set: { isRead: true } },
    { new: true },
  ).select('_id type title message link isRead createdAt').lean();
  if (!notification) throw new ApiError(404, 'Notification not found');
  res.json({ success: true, notification });
});

module.exports = { listNotifications, readAll, readOne };
