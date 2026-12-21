const jwt = require("jsonwebtoken");
const User = require("../models/User");

function publicUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    designation: user.designation || null,
    createdAt: user.createdAt,
  };
}

function assertJwtConfiguration() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret === "your_secure_random_secret" || secret.length < 32) {
    const error = new Error("JWT_SECRET must be set to a private value of at least 32 characters.");
    error.statusCode = 503;
    throw error;
  }
  return secret;
}

function createToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), ver: user.tokenVersion || 0 },
    assertJwtConfiguration(),
    { expiresIn: process.env.JWT_EXPIRES_IN || "1d" },
  );
}

async function register(req, res) {
  assertJwtConfiguration();

  const user = await User.create({
    name: req.body.name,
    email: req.body.email,
    password: req.body.password,
    role: req.body.role,
    designation: req.body.role === "developer" ? req.body.designation : undefined,
  });

  return res.status(201).json({
    success: true,
    data: { token: createToken(user), user: publicUser(user) },
  });
}

async function login(req, res) {
  assertJwtConfiguration();

  const user = await User.findOne({ email: req.body.email }).select("+password +tokenVersion");
  if (!user || !(await user.comparePassword(req.body.password))) {
    return res.status(401).json({ success: false, message: "Email or password is incorrect." });
  }

  return res.json({
    success: true,
    data: { token: createToken(user), user: publicUser(user) },
  });
}

function getCurrentUser(req, res) {
  return res.json({ success: true, data: { user: publicUser(req.user) } });
}

async function logout(req, res) {
  await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });
  return res.json({ success: true, message: "You have been signed out." });
}

async function updateProfile(req, res) {
  if (req.user.role !== "developer" && Object.hasOwn(req.body, "designation")) {
    return res.status(400).json({ success: false, message: "Only developers can update a designation." });
  }

  if (req.body.name !== undefined) req.user.name = req.body.name;
  if (req.body.designation !== undefined) req.user.designation = req.body.designation;
  await req.user.save();

  return res.json({ success: true, data: { user: publicUser(req.user) } });
}

module.exports = { register, login, getCurrentUser, logout, updateProfile };
