const express = require("express");
const { getTeam } = require("../controllers/teamController");
const { authenticate, allowRoles } = require("../middleware/authMiddleware");

const router = express.Router();
router.get("/", authenticate, allowRoles("manager"), getTeam);
module.exports = router;
