const mongoose = require("mongoose");
const Project = require("../models/Project");
const Task = require("../models/Task");
const User = require("../models/User");
const EmailLog = require("../models/EmailLog");
const httpError = require("../utils/httpError");
const { DESIGNATIONS } = require("../utils/constants");
const { calculateDeadlineRisk } = require("../services/deadlineService");

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function getTeam(req, res) {
  const { projectId, designation, q = "" } = req.query;
  if (designation && !DESIGNATIONS.includes(designation)) throw httpError(400, "The designation filter is invalid.");

  const projectFilter = { ownerId: req.user._id };
  if (projectId) {
    if (!mongoose.isValidObjectId(projectId)) throw httpError(400, "The project identifier is invalid.");
    projectFilter._id = projectId;
  }
  const projects = await Project.find(projectFilter).select("projectName members").lean();
  const projectIds = projects.map((project) => project._id);
  const projectNameById = new Map(projects.map((project) => [project._id.toString(), project.projectName]));
  const memberIds = [...new Set(projects.flatMap((project) => project.members.map((id) => id.toString())))];
  const userFilter = { _id: { $in: memberIds }, role: "developer" };
  if (designation) userFilter.designation = designation;
  if (q.trim()) userFilter.name = new RegExp(escapeRegex(q.trim().slice(0, 100)), "i");

  const members = await User.find(userFilter).select("name email designation").sort({ name: 1 }).lean();
  const memberIdsFiltered = members.map((member) => member._id);
  const tasks = memberIdsFiltered.length && projectIds.length
    ? await Task.find({ projectId: { $in: projectIds }, assignedTo: { $in: memberIdsFiltered } })
      .select("assignedTo projectId status priority dueDate")
      .lean()
    : [];
  const recentReminders = memberIdsFiltered.length
    ? await EmailLog.find({
      managerId: req.user._id,
      emailType: "manual_reminder",
      status: "smtp_accepted",
      recipientId: { $in: memberIdsFiltered },
    }).sort({ createdAt: -1 }).select("recipientId createdAt").lean()
    : [];
  const lastReminderByDeveloper = new Map();
  for (const log of recentReminders) {
    const key = log.recipientId.toString();
    if (!lastReminderByDeveloper.has(key)) lastReminderByDeveloper.set(key, log.createdAt);
  }
  const projectsByMember = new Map();
  for (const project of projects) {
    for (const memberId of project.members) {
      const key = memberId.toString();
      if (!projectsByMember.has(key)) projectsByMember.set(key, []);
      projectsByMember.get(key).push({ id: project._id.toString(), name: project.projectName });
    }
  }
  const tasksByMember = new Map();
  for (const task of tasks) {
    const key = task.assignedTo.toString();
    if (!tasksByMember.has(key)) tasksByMember.set(key, []);
    tasksByMember.get(key).push(task);
  }

  const developers = members.map((member) => {
    const assigned = tasksByMember.get(member._id.toString()) || [];
    const completed = assigned.filter((task) => task.status === "completed").length;
    const incomplete = assigned.filter((task) => task.status !== "completed");
    const risks = incomplete.map((task) => calculateDeadlineRisk(task).category);
    const overdue = risks.filter((risk) => risk === "OVERDUE").length;
    return {
      id: member._id.toString(),
      name: member.name,
      email: member.email,
      designation: member.designation,
      projects: projectsByMember.get(member._id.toString()) || [],
      totalTasks: assigned.length,
      completedTasks: completed,
      incompleteTasks: incomplete.length,
      workload: incomplete.length,
      overdueTasks: overdue,
      dueTodayTasks: risks.filter((risk) => risk === "DUE_TODAY").length,
      highPriorityTasks: incomplete.filter((task) => task.priority === "high").length,
      lastReminderAt: lastReminderByDeveloper.get(member._id.toString()) || null,
    };
  });

  const designationCounts = developers.reduce((counts, developer) => {
    counts[developer.designation] = (counts[developer.designation] || 0) + 1;
    return counts;
  }, {});
  return res.json({
    success: true,
    data: {
      developers,
      projectCounts: projects.map((project) => ({
        projectId: project._id.toString(),
        projectName: project.projectName,
        developerCount: project.members.length,
      })),
      designationCounts: Object.entries(designationCounts).map(([designationName, count]) => ({ designation: designationName, count })),
    },
  });
}

module.exports = { getTeam };
