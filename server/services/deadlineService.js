const Task = require("../models/Task");
const Project = require("../models/Project");
const User = require("../models/User");
const { formatCalendarDate } = require("../utils/dateUtils");

function calculateDeadlineRisk(task, today = formatCalendarDate(new Date())) {
  if (task.status === "completed") {
    return { category: "COMPLETED", daysRemaining: null };
  }

  const dueDate = formatCalendarDate(task.dueDate);
  const [dueYear, dueMonth, dueDay] = dueDate.split("-").map(Number);
  const [todayYear, todayMonth, todayDay] = today.split("-").map(Number);
  const dueUtc = Date.UTC(dueYear, dueMonth - 1, dueDay);
  const todayUtc = Date.UTC(todayYear, todayMonth - 1, todayDay);
  const daysRemaining = Math.round((dueUtc - todayUtc) / 86400000);

  if (daysRemaining < 0) return { category: "OVERDUE", daysRemaining };
  if (daysRemaining === 0) return { category: "DUE_TODAY", daysRemaining };
  if (daysRemaining <= 2) return { category: "DUE_SOON", daysRemaining };
  return { category: "ON_TRACK", daysRemaining };
}

function withDeadlineRisk(task, today) {
  const risk = calculateDeadlineRisk(task, today);
  return {
    ...task,
    deadlineRisk: risk.category,
    daysRemaining: risk.daysRemaining,
  };
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function getDeadlineAlerts(user, { risk, projectId, q } = {}) {
  let query;
  if (user.role === "manager") {
    query = { projectId: { $in: await Project.find({ ownerId: user._id }).distinct("_id") } };
  } else {
    query = { assignedTo: user._id };
  }
  if (projectId) {
    const membershipFilter = user.role === "manager"
      ? { _id: projectId, ownerId: user._id }
      : { _id: projectId, members: user._id };
    const allowed = await Project.exists(membershipFilter);
    query.projectId = allowed ? projectId : { $in: [] };
  }

  const statusFilter = risk === "COMPLETED" ? "completed" : { $ne: "completed" };
  const taskQuery = { ...query, status: statusFilter };
  if (q?.trim()) {
    const search = new RegExp(escapeRegex(q.trim().slice(0, 100)), "i");
    const authorizedProjectIds = query.projectId?.$in
      ? query.projectId.$in
      : query.projectId
        ? [query.projectId]
        : await Project.find({ members: user._id }).distinct("_id");
    const matchingProjects = await Project.find({
      _id: { $in: authorizedProjectIds },
      projectName: search,
    }).distinct("_id");
    const alternatives = [{ title: search }];
    if (matchingProjects.length) alternatives.push({ projectId: { $in: matchingProjects } });
    if (user.role === "manager") {
      const memberIds = await Project.find({ _id: { $in: authorizedProjectIds } }).distinct("members");
      const matchingUsers = await User.find({ _id: { $in: memberIds }, name: search }).distinct("_id");
      if (matchingUsers.length) alternatives.push({ assignedTo: { $in: matchingUsers } });
    }
    taskQuery.$or = alternatives;
  }
  const tasks = await Task.find(taskQuery)
    .populate("projectId", "projectName")
    .populate("assignedTo", user.role === "manager" ? "name designation email" : "name designation")
    .sort({ dueDate: 1 })
    .lean();

  const alerts = tasks.map((task) => {
    const result = withDeadlineRisk({
      ...task,
      projectName: task.projectId?.projectName,
      dueDate: formatCalendarDate(task.dueDate),
      assignee: task.assignedTo ? {
        id: task.assignedTo._id.toString(),
        name: task.assignedTo.name,
        designation: task.assignedTo.designation,
        email: user.role === "manager" ? task.assignedTo.email : undefined,
      } : null,
    });
    if (user.role !== "manager" && result.assignee) delete result.assignee.email;
    return result;
  }).filter((task) => !risk || task.deadlineRisk === risk);

  return alerts;
}

module.exports = { calculateDeadlineRisk, withDeadlineRisk, getDeadlineAlerts };
