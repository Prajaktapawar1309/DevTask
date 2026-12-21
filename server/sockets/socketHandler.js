const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { setSocketServer } = require("../services/notificationService");

function configureSocket(io) {
  setSocketServer(io);

  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token || !process.env.JWT_SECRET || process.env.JWT_SECRET === "your_secure_random_secret") {
      return next(new Error("Authentication required."));
    }

    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(payload.sub).select("+tokenVersion");
      if (!user || payload.ver !== user.tokenVersion) return next(new Error("Session is invalid."));
      socket.data.userId = user._id.toString();
      return next();
    } catch {
      return next(new Error("Session is invalid."));
    }
  });

  io.on("connection", (socket) => {
    socket.join(`user:${socket.data.userId}`);
  });

  return io;
}

module.exports = configureSocket;
