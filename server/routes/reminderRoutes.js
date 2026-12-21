const express = require("express");
const { body } = require("express-validator");
const { previewReminder, sendReminder, listEmailLogs } = require("../controllers/reminderController");
const { authenticate, allowRoles } = require("../middleware/authMiddleware");
const validateRequest = require("../middleware/validationMiddleware");
const { reminderRateLimit } = require("../middleware/reminderRateLimit");

const router = express.Router();
const developerIdValidator = [
  body("developerId").isMongoId().withMessage("Choose a valid developer."),
  body().custom((value) => Object.keys(value).length === 1 && Object.keys(value)[0] === "developerId")
    .withMessage("Only the selected developer can be submitted."),
];

router.use(authenticate);
router.get("/logs", listEmailLogs);
router.post("/preview", allowRoles("manager"), developerIdValidator, validateRequest, previewReminder);
router.post("/send", allowRoles("manager"), reminderRateLimit, developerIdValidator, validateRequest, sendReminder);

module.exports = router;
