const jwt = require("jsonwebtoken");
const User = require("../models/User");

async function authenticate(req, res, next) {
  const authorization = req.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ success: false, message: "Sign in to continue." });
  }

  if (!process.env.JWT_SECRET || process.env.JWT_SECRET === "your_secure_random_secret") {
    return res.status(500).json({ success: false, message: "Authentication is not configured." });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.sub).select("+tokenVersion");

    if (!user || payload.ver !== user.tokenVersion) {
      return res.status(401).json({ success: false, message: "Your session is no longer valid." });
    }

    req.user = user;
    return next();
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({ success: false, message: "Your session has expired. Sign in again." });
    }
    if (error.name === "JsonWebTokenError" || error.name === "CastError") {
      return res.status(401).json({ success: false, message: "Your session is not valid. Sign in again." });
    }
    return next(error);
  }
}

function allowRoles(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: "You do not have permission to do that." });
    }
    return next();
  };
}

module.exports = { authenticate, allowRoles };
