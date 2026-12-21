const mongoose = require("mongoose");
const Project = require("../models/Project");
const Task = require("../models/Task");
const User = require("../models/User");
const httpError = require("../utils/httpError");
const { dateOnlyToStoredDate, formatCalendarDate } = require("../utils/dateUtils");
const { TASK_PRIORITIES, TASK_STATUSES } = require("../utils/constants");
const { findAccessibleProject } = require("./projectController");
const { withDeadlineRisk } = require("../services/deadlineService");
const { DESIGNATIONS } = require("../utils/constants");
const { createNotification, emitToUser } = require("../services/notificationService");
const { sendTrackedEmail, taskAssignmentHtml } = require("../services/emailService");

function assertObjectId(value, label) {
  if (!mongoose.isValidObjectId(value)) throw httpError(400, `The ${label} identifier is invalid.`);
}

function safeRegex(value) {
  return new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
}

function serializeTask(task) {
  return {
    ...task,
    id: task._id.toString(),
    projectId: task.projectId?._id ? task.projectId._id.toString() : task.projectId?.toString(),
    projectName: task.projectId?.projectName,
    assignedTo: task.assignedTo?._id ? task.assignedTo._id.toString() : task.assignedTo?.toString(),
    assignee: task.assignedTo?._id ? {
      id: task.assignedTo._id.toString(),
      name: task.assignedTo.name,
      email: task.assignedTo.email,
      designation: task.assignedTo.designation,
    } : undefined,
    dueDate: formatCalendarDate(task.dueDate),
  };
}

async function notifyAssignment(task, manager, emailType) {
  const assignee = task.assignee;
  const taskId = task.id;
  const projectId = task.projectId;
  let notificationStatus = "created";
  try {
    await createNotification({
      recipientId: assignee.id,
      taskId,
      projectId,
      type: emailType === "task_reassignment" ? "task_reassigned" : "task_assigned",
      message: emailType === "task_reassignment"
        ? `A task was reassigned to you: "${task.title}".`
        : `You were assigned a new task: "${task.title}".`,
    });
  } catch (error) {
    notificationStatus = "failed";
    console.error("Task notification could not be saved:", error.message);
  }

  let emailResult;
  try {
    emailResult = await sendTrackedEmail({
      recipientId: assignee.id,
      recipientEmail: assignee.email,
      managerId: manager._id,
      projectIds: [projectId],
      taskId,
      emailType,
      subject: "DevTask | New Task Assigned to You",
      html: taskAssignmentHtml({
        developerName: assignee.name,
        managerName: manager.name,
        projectName: task.projectName,
        task,
      }),
    });
  } catch (error) {
    emailResult = { status: "failed", error: error.message };
    console.error("Task assignment email could not be recorded:", error.message);
  }

  emitToUser(manager._id, "task:changed", { taskId, projectId });
  emitToUser(assignee.id, "task:changed", { taskId, projectId });
  try {
    await createNotification({
      recipientId: manager._id,
      taskId,
      projectId,
      type: "assignment_email_result",
      message: emailResult.status === "smtp_accepted"
        ? `Assignment email for "${task.title}" was accepted by SMTP.`
        : `Assignment email for "${task.title}" failed: ${emailResult.error || "SMTP is unavailable."}`,
    });
  } catch (error) {
    console.error("Assignment result notification could not be saved:", error.message);
  }
  return { status: emailResult.status, error: emailResult.error, notificationStatus };
}

async function validateProjectAndAssignee(projectId, assigneeId, requiredDesignation, managerId) {
  assertObjectId(projectId, "project");
  assertObjectId(assigneeId, "developer");
  const project = await Project.findOne({ _id: projectId, ownerId: managerId }).select("_id members");
  if (!project) throw httpError(404, "Project not found.");
  if (!project.members.some((memberId) => memberId.equals(assigneeId))) {
    throw httpError(400, "The assigned developer must belong to this project.");
  }

  const developer = await User.findOne({ _id: assigneeId, role: "developer" }).select("name email designation");
  if (!developer) throw httpError(400, "Choose an active developer.");
  if (requiredDesignation && developer.designation !== requiredDesignation) {
    throw httpError(400, "The assigned developer does not match the required designation.");
  }
  return { project, developer };
}

async function listTasks(req, res) {
  const {
    projectId,
    assignedTo,
    designation,
    deadlineRisk: requestedDeadlineRisk,
    status,
    priority,
    q,
    sort = "dueDate",
    order = "asc",
  } = req.query;
  const deadlineRisk = requestedDeadlineRisk?.toUpperCase();

  if (status && !TASK_STATUSES.includes(status)) throw httpError(400, "The status filter is invalid.");
  if (priority && !TASK_PRIORITIES.includes(priority)) throw httpError(400, "The priority filter is invalid.");
  if (designation && !DESIGNATIONS.includes(designation)) {
    throw httpError(400, "The designation filter is invalid.");
  }
  if (deadlineRisk && !["COMPLETED", "OVERDUE", "DUE_TODAY", "DUE_SOON", "ON_TRACK"].includes(deadlineRisk)) {
    throw httpError(400, "The deadline risk filter is invalid.");
  }
  if (!["dueDate", "priority", "createdAt"].includes(sort)) throw httpError(400, "The sort field is invalid.");
  if (!["asc", "desc"].includes(order)) throw httpError(400, "The sort order is invalid.");

  let projectIds;
  let eligibleMemberIds = [];
  if (req.user.role === "manager") {
    const projects = await Project.find({ ownerId: req.user._id }).select("_id members projectName").lean();
    projectIds = projects.map((project) => project._id);
    eligibleMemberIds = [...new Set(projects.flatMap((project) => project.members.map((id) => id.toString())))];
    if (projectId) {
      assertObjectId(projectId, "project");
      projectIds = projectIds.filter((id) => id.toString() === projectId);
    }
    if (assignedTo) {
      assertObjectId(assignedTo, "developer");
      eligibleMemberIds = eligibleMemberIds.filter((id) => id === assignedTo);
    }
    if (designation) {
      const users = await User.find({
        _id: { $in: eligibleMemberIds },
        role: "developer",
        designation,
      }).distinct("_id");
      eligibleMemberIds = users.map((id) => id.toString());
    }
  } else {
    const memberships = await Project.find({ members: req.user._id }).select("_id projectName").lean();
    projectIds = memberships.map((project) => project._id);
    if (projectId) {
      assertObjectId(projectId, "project");
      projectIds = projectIds.filter((id) => id.toString() === projectId);
    }
    if (designation && req.user.designation !== designation) projectIds = [];
  }

  const filter = req.user.role === "manager"
    ? { projectId: { $in: projectIds }, assignedTo: { $in: eligibleMemberIds } }
    : { projectId: { $in: projectIds }, assignedTo: req.user._id };
  if (status) filter.status = status;
  if (priority) filter.priority = priority;

  if (q) {
    const search = safeRegex(q.slice(0, 100));
    const alternatives = [{ title: search }];
    const matchingProjects = await Project.find({
      _id: { $in: projectIds },
      projectName: search,
    }).distinct("_id");
    const matchingUsers = req.user.role === "manager"
      ? await User.find({ _id: { $in: eligibleMemberIds }, name: search }).distinct("_id")
      : [];
    if (matchingProjects.length) alternatives.push({ projectId: { $in: matchingProjects } });
    if (matchingUsers.length) alternatives.push({ assignedTo: { $in: matchingUsers } });
    filter.$or = alternatives;
  }

  let query = Task.find(filter)
    .populate("projectId", "projectName")
    .populate("assignedTo", "name email designation")
    .sort({ [sort]: order === "asc" ? 1 : -1, _id: 1 });
  let tasks = await query.lean();

  if (sort === "priority") {
    const rank = { high: 0, medium: 1, low: 2 };
    tasks.sort((a, b) => (rank[a.priority] - rank[b.priority]) * (order === "asc" ? 1 : -1));
  }

  const tasksWithRisk = tasks.map((task) => withDeadlineRisk(task));
  const filteredTasks = deadlineRisk
    ? tasksWithRisk.filter((task) => task.deadlineRisk === deadlineRisk)
    : tasksWithRisk;
  return res.json({ success: true, data: { tasks: filteredTasks.map(serializeTask) } });
}

async function createTask(req, res) {
  const requiredDesignation = req.body.requiredDesignation || null;
  const { project } = await validateProjectAndAssignee(
    req.body.projectId,
    req.body.assignedTo,
    requiredDesignation,
    req.user._id,
  );
  const task = await Task.create({
    title: req.body.title,
    description: req.body.description,
    projectId: project._id,
    assignedTo: req.body.assignedTo,
    requiredDesignation,
    priority: req.body.priority || "medium",
    status: req.body.status || "todo",
    dueDate: dateOnlyToStoredDate(req.body.dueDate),
  });
  const populated = await Task.findById(task._id)
    .populate("projectId", "projectName")
    .populate("assignedTo", "name email designation")
    .lean();
  const taskView = serializeTask(populated);
  const delivery = await notifyAssignment(taskView, req.user, "task_assignment");

  return res.status(201).json({ success: true, data: { task: taskView, emailDelivery: delivery } });
}

async function getTask(req, res) {
  assertObjectId(req.params.id, "task");
  const task = await Task.findById(req.params.id)
    .populate("projectId", "projectName ownerId members")
    .populate("assignedTo", "name email designation")
    .lean();
  if (!task) throw httpError(404, "Task not found.");

  const canAccess = req.user.role === "manager"
    ? task.projectId.ownerId.equals(req.user._id)
    : task.assignedTo._id.equals(req.user._id);
  if (!canAccess) throw httpError(404, "Task not found.");
  if (req.user.role !== "manager") delete task.assignedTo.email;

  return res.json({ success: true, data: { task: serializeTask(task) } });
}

async function updateTask(req, res) {
  assertObjectId(req.params.id, "task");
  const current = await Task.findById(req.params.id).populate("projectId", "ownerId");
  if (!current || !current.projectId.ownerId.equals(req.user._id)) throw httpError(404, "Task not found.");

  const nextProjectId = req.body.projectId || current.projectId._id;
  const nextAssignee = req.body.assignedTo || current.assignedTo;
  const nextDesignation = req.body.requiredDesignation === undefined
    ? current.requiredDesignation
    : req.body.requiredDesignation || null;
  await validateProjectAndAssignee(nextProjectId, nextAssignee, nextDesignation, req.user._id);
  const previousAssigneeId = current.assignedTo.toString();
  const assignmentChanged = previousAssigneeId !== nextAssignee.toString();
  const taskDetailsChanged = ["title", "description", "priority", "dueDate", "status"]
    .some((field) => req.body[field] !== undefined)
    || req.body.projectId !== undefined
    || req.body.requiredDesignation !== undefined;

  for (const field of ["title", "description", "priority", "status"]) {
    if (req.body[field] !== undefined) current[field] = req.body[field];
  }
  if (req.body.dueDate !== undefined) current.dueDate = dateOnlyToStoredDate(req.body.dueDate);
  current.projectId = nextProjectId;
  current.assignedTo = nextAssignee;
  current.requiredDesignation = nextDesignation;
  await current.save();

  const updated = await Task.findById(current._id)
    .populate("projectId", "projectName")
    .populate("assignedTo", "name email designation")
    .lean();
  const taskView = serializeTask(updated);
  let emailDelivery = null;
  if (assignmentChanged) {
    try {
      await createNotification({
        recipientId: previousAssigneeId,
        projectId: taskView.projectId,
        type: "task_reassigned_away",
        message: `The task "${taskView.title}" was reassigned to another developer.`,
      });
    } catch (error) {
      console.error("Reassignment notification could not be saved:", error.message);
    }
    emailDelivery = await notifyAssignment(taskView, req.user, "task_reassignment");
  } else if (taskDetailsChanged) {
    try {
      await createNotification({
        recipientId: taskView.assignee.id,
        taskId: taskView.id,
        projectId: taskView.projectId,
        type: "task_updated",
        message: `Important details changed for "${taskView.title}".`,
      });
    } catch (error) {
      console.error("Task update notification could not be saved:", error.message);
    }
  }
  emitToUser(req.user._id, "task:changed", { taskId: taskView.id, projectId: taskView.projectId });
  emitToUser(taskView.assignee.id, "task:changed", { taskId: taskView.id, projectId: taskView.projectId });
  return res.json({ success: true, data: { task: taskView, emailDelivery } });
}

async function deleteTask(req, res) {
  assertObjectId(req.params.id, "task");
  const task = await Task.findById(req.params.id).populate("projectId", "ownerId");
  if (!task || !task.projectId.ownerId.equals(req.user._id)) throw httpError(404, "Task not found.");
  const taskId = task._id.toString();
  const projectId = task.projectId._id.toString();
  const assigneeId = task.assignedTo.toString();
  await Notification.deleteMany({ taskId: task._id });
  await Task.deleteOne({ _id: task._id });
  try {
    await createNotification({
      recipientId: assigneeId,
      projectId,
      type: "task_removed",
      message: "A task assigned to you was removed by the project manager.",
    });
  } catch (error) {
    console.error("Task deletion notification could not be saved:", error.message);
  }
  emitToUser(req.user._id, "task:changed", { taskId, projectId });
  emitToUser(assigneeId, "task:changed", { taskId, projectId });
  return res.json({ success: true, message: "Task deleted." });
}

async function updateTaskStatus(req, res) {
  if (req.user.role !== "developer") throw httpError(403, "Only the assigned developer can update task status.");
  assertObjectId(req.params.id, "task");
  const task = await Task.findOne({ _id: req.params.id, assignedTo: req.user._id });
  if (!task) throw httpError(404, "Task not found.");
  task.status = req.body.status;
  await task.save();
  const updated = await Task.findById(task._id)
    .populate("projectId", "projectName ownerId")
    .populate("assignedTo", "name email designation")
    .lean();
  const taskView = serializeTask(updated);
  try {
    await createNotification({
      recipientId: updated.projectId.ownerId,
      taskId: updated._id,
      projectId: updated.projectId._id,
      type: updated.status === "completed" ? "task_completed" : "task_status_updated",
      message: updated.status === "completed"
        ? `${updated.assignedTo.name} completed "${updated.title}".`
        : `${updated.assignedTo.name} updated "${updated.title}" to ${updated.status.replaceAll("_", " ")}.`,
    });
  } catch (error) {
    console.error("Task status notification could not be saved:", error.message);
  }
  emitToUser(updated.projectId.ownerId, "task:changed", { taskId: taskView.id, projectId: taskView.projectId });
  emitToUser(req.user._id, "task:changed", { taskId: taskView.id, projectId: taskView.projectId });
  return res.json({ success: true, data: { task: taskView } });
}

module.exports = {
  listTasks,
  createTask,
  getTask,
  updateTask,
  deleteTask,
  updateTaskStatus,
};
