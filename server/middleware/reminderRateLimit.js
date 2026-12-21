const { rateLimit } = require("express-rate-limit");

const reminderRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { success: false, message: "Too many reminder requests. Try again later." },
});

module.exports = { reminderRateLimit };
