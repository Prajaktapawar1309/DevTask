const express = require("express");
const {
  listTasks,
  createTask,
  getTask,
  updateTask,
  deleteTask,
  updateTaskStatus,
} = require("../controllers/taskController");
const { authenticate, allowRoles } = require("../middleware/authMiddleware");
const validateRequest = require("../middleware/validationMiddleware");
const {
  createTaskValidators,
  updateTaskValidators,
  statusValidators,
} = require("../validators/taskValidators");
const { getWorkload, getDeadlineAlertsForUser } = require("../controllers/taskAnalyticsController");

const router = express.Router();

router.use(authenticate);
router.get("/", listTasks);
router.post("/", allowRoles("manager"), createTaskValidators, validateRequest, createTask);
router.get("/workload/:projectId", allowRoles("manager"), getWorkload);
router.get("/deadline-alerts", getDeadlineAlertsForUser);
router.patch("/:id/status", allowRoles("developer"), statusValidators, validateRequest, updateTaskStatus);
router.get("/:id", getTask);
router.put("/:id", allowRoles("manager"), updateTaskValidators, validateRequest, updateTask);
router.delete("/:id", allowRoles("manager"), deleteTask);

module.exports = router;
