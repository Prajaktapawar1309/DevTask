const Notification = require("../models/Notification");

let socketServer = null;

function setSocketServer(io) {
  socketServer = io;
}

function emitToUser(userId, event, payload) {
  if (socketServer) socketServer.to(`user:${userId.toString()}`).emit(event, payload);
}

async function createNotification({
  recipientId,
  taskId = null,
  projectId = null,
  type,
  message,
  deduplicationKey,
}) {
  if (deduplicationKey) {
    const existing = await Notification.findOne({ deduplicationKey });
    if (existing) return existing;
  }

  let notification;
  try {
    [notification] = await Notification.create([{
      recipientId,
      taskId,
      projectId,
      type,
      message,
      deduplicationKey,
    }]);
  } catch (error) {
    if (error.code === 11000 && deduplicationKey) {
      return Notification.findOne({ deduplicationKey });
    }
    throw error;
  }

  emitToUser(recipientId, "notification:new", notification.toObject());
  emitToUser(recipientId, "dashboard:refresh", { reason: type });
  return notification;
}

function emitProjectUpdate(userIds, payload) {
  for (const userId of userIds) emitToUser(userId, "project:updated", payload);
}

module.exports = { setSocketServer, emitToUser, emitProjectUpdate, createNotification };
