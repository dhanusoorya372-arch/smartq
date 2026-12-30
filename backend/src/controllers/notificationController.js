const Notification = require('../models/Notification');
const { asyncHandler } = require('../middleware/errorHandler');

const listMyNotifications = asyncHandler(async (req, res) => {
  const notifications = await Notification.find({ userId: req.user._id })
    .sort({ createdAt: -1 })
    .limit(30);
  const unreadCount = await Notification.countDocuments({ userId: req.user._id, isRead: false });
  res.json({ success: true, data: { notifications, unreadCount } });
});

const markAsRead = asyncHandler(async (req, res) => {
  await Notification.findOneAndUpdate(
    { notificationId: req.params.id, userId: req.user._id },
    { $set: { isRead: true } }
  );
  res.json({ success: true, message: 'Notification marked as read.' });
});

const markAllAsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ userId: req.user._id, isRead: false }, { $set: { isRead: true } });
  res.json({ success: true, message: 'All notifications marked as read.' });
});

module.exports = { listMyNotifications, markAsRead, markAllAsRead };
