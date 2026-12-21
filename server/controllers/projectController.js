const crypto = require("node:crypto");
const mongoose = require("mongoose");
const Notification = require("../models/Notification");
const Project = require("../models/Project");
const Task = require("../models/Task");
const User = require("../models/User");
const httpError = require("../utils/httpError");
const { createNotification, emitProjectUpdate, emitToUser } = require("../services/notificationService");

function assertObjectId(value) {
  if (!mongoose.isValidObjectId(value)) throw httpError(400, "The project identifier is invalid.");
}

async function findAccessibleProject(projectId, user) {
  assertObjectId(projectId);
  const project = await Project.findById(projectId).populate("members", "name email role designation");
  if (!project) throw httpError(404, "Project not found.");

  const isOwner = user.role === "manager" && project.ownerId.equals(user._id);
  const isMember = user.role === "developer" && project.members.some((member) => member._id.equals(user._id));
  if (!isOwner && !isMember) throw httpError(404, "Project not found.");
  return project;
}

async function getTaskStats(projectIds) {
  if (projectIds.length === 0) return new Map();
  const grouped = await Task.aggregate([
    { $match: { projectId: { $in: projectIds } } },
    {
      $group: {
        _id: "$projectId",
        totalTasks: { $sum: 1 },
        completedTasks: { $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] } },
        todoTasks: { $sum: { $cond: [{ $eq: ["$status", "todo"] }, 1, 0] } },
        inProgressTasks: { $sum: { $cond: [{ $eq: ["$status", "in_progress"] }, 1, 0] } },
      },
    },
  ]);
  return new Map(grouped.map((item) => [item._id.toString(), item]));
}

function projectSummary(project, stats, includeInvitationCode) {
  const values = stats.get(project._id.toString()) || {
    totalTasks: 0,
    completedTasks: 0,
    todoTasks: 0,
    inProgressTasks: 0,
  };
  const result = {
    id: project._id.toString(),
    projectName: project.projectName,
    description: project.description,
    ownerId: project.ownerId.toString(),
    members: project.members,
    totalDevelopers: project.members.length,
    totalTasks: values.totalTasks,
    completedTasks: values.completedTasks,
    pendingTasks: values.todoTasks + values.inProgressTasks,
    progressPercent: values.totalTasks
      ? Math.round((values.completedTasks / values.totalTasks) * 100)
      : 0,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
  };
  if (includeInvitationCode) result.invitationCode = project.invitationCode;
  return result;
}

async function listProjects(req, res) {
  const filter = req.user.role === "manager"
    ? { ownerId: req.user._id }
    : { members: req.user._id };
  const projects = await Project.find(filter)
    .populate("members", req.user.role === "manager" ? "name email role designation" : "name role designation")
    .sort({ updatedAt: -1 })
    .lean();
  const stats = await getTaskStats(projects.map((project) => project._id));

  return res.json({
    success: true,
    data: {
      projects: projects.map((project) => projectSummary(project, stats, req.user.role === "manager")),
    },
  });
}

async function createProject(req, res) {
  const project = await Project.create({
    projectName: req.body.projectName,
    description: req.body.description,
    ownerId: req.user._id,
    members: [],
    invitationCode: crypto.randomBytes(5).toString("hex").toUpperCase(),
  });
  return res.status(201).json({
    success: true,
    data: { project: projectSummary(project, new Map(), true) },
  });
}

async function getProject(req, res) {
  const project = await findAccessibleProject(req.params.id, req.user);
  const taskFilter = { projectId: project._id };
  if (req.user.role === "developer") taskFilter.assignedTo = req.user._id;
  const [stats, tasks] = await Promise.all([
    getTaskStats([project._id]),
    Task.find(taskFilter)
      .populate("assignedTo", req.user.role === "manager" ? "name email designation" : "name designation")
      .sort({ dueDate: 1, createdAt: -1 })
      .lean(),
  ]);

  const safeProject = project.toObject();
  if (req.user.role !== "manager") delete safeProject.invitationCode;
  if (req.user.role !== "manager") {
    safeProject.members = safeProject.members.map(({ _id, name, designation }) => ({ _id, name, designation }));
  }

  return res.json({
    success: true,
    data: {
      project: projectSummary(safeProject, stats, req.user.role === "manager"),
      tasks,
    },
  });
}

async function updateProject(req, res) {
  assertObjectId(req.params.id);
  const project = await Project.findOne({ _id: req.params.id, ownerId: req.user._id });
  if (!project) throw httpError(404, "Project not found.");

  if (req.body.projectName !== undefined) project.projectName = req.body.projectName;
  if (req.body.description !== undefined) project.description = req.body.description;
  await project.save();

  const populated = await Project.findById(project._id).populate("members", "name email role designation").lean();
  for (const member of populated.members) {
    try {
      await createNotification({
        recipientId: member._id,
        projectId: project._id,
        type: "project_updated",
        message: `Project details were updated: "${project.projectName}".`,
      });
    } catch (error) {
      console.error("Project update notification could not be saved:", error.message);
    }
  }
  emitProjectUpdate([req.user._id, ...populated.members.map((member) => member._id)], {
    projectId: project._id.toString(),
  });
  return res.json({
    success: true,
    data: { project: projectSummary(populated, await getTaskStats([project._id]), true) },
  });
}

async function deleteProject(req, res) {
  assertObjectId(req.params.id);
  const project = await Project.findOne({ _id: req.params.id, ownerId: req.user._id }).select("_id");
  if (!project) throw httpError(404, "Project not found.");

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const taskIds = await Task.find({ projectId: project._id }).distinct("_id").session(session);
      await Notification.deleteMany({
        $or: [{ projectId: project._id }, { taskId: { $in: taskIds } }],
      }).session(session);
      await Task.deleteMany({ projectId: project._id }).session(session);
      await Project.deleteOne({ _id: project._id }).session(session);
    });
  } finally {
    await session.endSession();
  }

  return res.json({ success: true, message: "Project and its active tasks were deleted." });
}

async function joinProject(req, res) {
  const invitationCode = req.body.invitationCode.trim().toUpperCase();
  const project = await Project.findOne({ invitationCode });
  if (!project) throw httpError(404, "That invitation code is not valid.");
  if (project.ownerId.equals(req.user._id)) throw httpError(400, "You already own this project.");
  if (project.members.some((memberId) => memberId.equals(req.user._id))) {
    throw httpError(409, "You have already joined this project.");
  }

  project.members.addToSet(req.user._id);
  await project.save();
  try {
    await createNotification({
      recipientId: project.ownerId,
      projectId: project._id,
      type: "developer_joined",
      message: `${req.user.name} joined "${project.projectName}".`,
    });
  } catch (error) {
    console.error("Project join notification could not be saved:", error.message);
  }
  emitToUser(req.user._id, "project:updated", { projectId: project._id.toString() });
  emitToUser(project.ownerId, "project:updated", { projectId: project._id.toString() });
  return res.status(200).json({
    success: true,
    data: { project: { id: project._id.toString(), projectName: project.projectName } },
  });
}

async function listProjectMembers(req, res) {
  const project = await findAccessibleProject(req.params.id, req.user);
  const isManager = req.user.role === "manager";
  const members = project.members.map((member) => {
    const item = {
      id: member._id.toString(),
      name: member.name,
      designation: member.designation,
    };
    if (isManager) item.email = member.email;
    return item;
  });

  return res.json({ success: true, data: { members } });
}

module.exports = {
  listProjects,
  createProject,
  getProject,
  updateProject,
  deleteProject,
  joinProject,
  listProjectMembers,
  findAccessibleProject,
};
