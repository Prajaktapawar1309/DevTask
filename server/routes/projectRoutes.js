const express = require("express");
const {
  listProjects,
  createProject,
  getProject,
  updateProject,
  deleteProject,
  joinProject,
  listProjectMembers,
} = require("../controllers/projectController");
const { authenticate, allowRoles } = require("../middleware/authMiddleware");
const validateRequest = require("../middleware/validationMiddleware");
const {
  createProjectValidators,
  updateProjectValidators,
  joinProjectValidators,
} = require("../validators/projectValidators");

const router = express.Router();

router.use(authenticate);
router.get("/", listProjects);
router.post("/", allowRoles("manager"), createProjectValidators, validateRequest, createProject);
router.post("/join", allowRoles("developer"), joinProjectValidators, validateRequest, joinProject);
router.get("/:id/members", listProjectMembers);
router.get("/:id", getProject);
router.put("/:id", allowRoles("manager"), updateProjectValidators, validateRequest, updateProject);
router.delete("/:id", allowRoles("manager"), deleteProject);

module.exports = router;
