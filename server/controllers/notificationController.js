const mongoose = require("mongoose");
const Notification = require("../models/Notification");
const httpError = require("../utils/httpError");
const { emitToUser } = require("../services/notificationService");

async function listNotifications(req, res) {
  const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 30, 1), 100);
  const [notifications, unreadCount] = await Promise.all([
    Notification.find({ recipientId: req.user._id }).sort({ createdAt: -1 }).limit(limit).lean(),
    Notification.countDocuments({ recipientId: req.user._id, isRead: false }),
  ]);
  return res.json({ success: true, data: { notifications, unreadCount } });
}

async function markRead(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) throw httpError(400, "The notification identifier is invalid.");
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, recipientId: req.user._id },
    { isRead: true },
    { new: true },
  );
  if (!notification) throw httpError(404, "Notification not found.");
  emitToUser(req.user._id, "notification:read", { id: notification._id.toString() });
  return res.json({ success: true, data: { notification } });
}

async function markAllRead(req, res) {
  await Notification.updateMany({ recipientId: req.user._id, isRead: false }, { isRead: true });
  emitToUser(req.user._id, "notification:read-all", {});
  return res.json({ success: true, message: "All notifications marked as read." });
}

module.exports = { listNotifications, markRead, markAllRead };
