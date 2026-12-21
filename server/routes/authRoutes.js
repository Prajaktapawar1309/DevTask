const express = require("express");
const { rateLimit } = require("express-rate-limit");
const {
  register,
  login,
  getCurrentUser,
  logout,
  updateProfile,
} = require("../controllers/authController");
const { authenticate } = require("../middleware/authMiddleware");
const validateRequest = require("../middleware/validationMiddleware");
const {
  registerValidators,
  loginValidators,
  profileValidators,
} = require("../validators/authValidators");

const router = express.Router();
const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { success: false, message: "Too many sign-in attempts. Try again in 15 minutes." },
});

router.post("/register", authRateLimit, registerValidators, validateRequest, register);
router.post("/login", authRateLimit, loginValidators, validateRequest, login);
router.get("/me", authenticate, getCurrentUser);
router.post("/logout", authenticate, logout);
router.patch("/profile", authenticate, profileValidators, validateRequest, updateProfile);

module.exports = router;
