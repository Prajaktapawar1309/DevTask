const mongoose = require("mongoose");
const EmailLog = require("../models/EmailLog");
const Project = require("../models/Project");
const Task = require("../models/Task");
const User = require("../models/User");
const httpError = require("../utils/httpError");
const { calculateDeadlineRisk } = require("../services/deadlineService");
const { formatCalendarDate } = require("../utils/dateUtils");
const { reminderHtml, sendTrackedEmail } = require("../services/emailService");
const { createNotification } = require("../services/notificationService");

async function getReminderContext(manager, developerId) {
  if (!mongoose.isValidObjectId(developerId)) throw httpError(400, "The developer identifier is invalid.");
  const projects = await Project.find({ ownerId: manager._id, members: developerId })
    .select("projectName")
    .lean();
  if (!projects.length) throw httpError(404, "Developer is not a member of your projects.");
  const developer = await User.findOne({ _id: developerId, role: "developer" }).select("name email designation");
  if (!developer) throw httpError(404, "Developer not found.");

  const tasks = await Task.find({
    projectId: { $in: projects.map((project) => project._id) },
    assignedTo: developer._id,
    status: { $in: ["todo", "in_progress"] },
  })
    .populate("projectId", "projectName")
    .sort({ dueDate: 1 })
    .lean();

  return { developer, projects, tasks };
}

function reminderSummary(tasks) {
  const risks = tasks.map((task) => calculateDeadlineRisk(task).category);
  return {
    pendingTaskCount: tasks.length,
    highPriorityTaskCount: tasks.filter((task) => task.priority === "high").length,
    overdueTaskCount: risks.filter((risk) => risk === "OVERDUE").length,
    dueTodayTaskCount: risks.filter((risk) => risk === "DUE_TODAY").length,
  };
}

function taskPreview(task) {
  const risk = calculateDeadlineRisk(task);
  return {
    id: task._id.toString(),
    title: task.title,
    projectName: task.projectId?.projectName,
    priority: task.priority,
    status: task.status,
    dueDate: formatCalendarDate(task.dueDate),
    deadlineRisk: risk.category,
    daysRemaining: risk.daysRemaining,
  };
}

async function previewReminder(req, res) {
  const { developer, projects, tasks } = await getReminderContext(req.user, req.body.developerId);
  const summary = reminderSummary(tasks);
  return res.json({
    success: true,
    data: {
      recipient: {
        id: developer._id.toString(),
        name: developer.name,
        email: developer.email,
        designation: developer.designation,
      },
      summary,
      tasks: tasks.map(taskPreview),
      projectIds: projects.map((project) => project._id.toString()),
      subject: "DevTask | Task Reminder from Your Project Manager",
      html: reminderHtml({ developerName: developer.name, managerName: req.user.name, tasks }),
      willSend: tasks.length > 0,
    },
  });
}

async function sendReminder(req, res) {
  const { developer, projects, tasks } = await getReminderContext(req.user, req.body.developerId);
  if (!tasks.length) throw httpError(400, "There are no incomplete tasks to include in this reminder.");

  const cooldownStart = new Date(Date.now() - 30 * 60 * 1000);
  const recentReminder = await EmailLog.findOne({
    managerId: req.user._id,
    recipientId: developer._id,
    emailType: "manual_reminder",
    createdAt: { $gte: cooldownStart },
  });
  if (recentReminder) throw httpError(429, "A reminder was sent or attempted for this developer in the last 30 minutes.");

  const subject = "DevTask | Task Reminder from Your Project Manager";
  const result = await sendTrackedEmail({
    recipientId: developer._id,
    recipientEmail: developer.email,
    managerId: req.user._id,
    projectIds: projects.map((project) => project._id),
    emailType: "manual_reminder",
    subject,
    html: reminderHtml({ developerName: developer.name, managerName: req.user.name, tasks }),
    deduplicationKey: `manual-reminder:${req.user._id}:${developer._id}:${Math.floor(Date.now() / (30 * 60 * 1000))}`,
  });
  try {
    await createNotification({
      recipientId: req.user._id,
      type: "email_send_result",
      message: result.status === "smtp_accepted"
        ? `Reminder to ${developer.name} was accepted by SMTP.`
        : result.status === "duplicate"
          ? `A reminder to ${developer.name} was already attempted in this time window.`
          : `Reminder to ${developer.name} failed: ${result.error || "SMTP is unavailable."}`,
    });
  } catch (error) {
    console.error("Email result notification could not be saved:", error.message);
  }
  if (result.status === "duplicate") {
    throw httpError(429, "A reminder was already attempted in this time window.");
  }
  return res.status(result.status === "smtp_accepted" ? 201 : 502).json({
    success: result.status === "smtp_accepted",
    data: { status: result.status, recipientName: developer.name, error: result.error },
    message: result.status === "smtp_accepted"
      ? "SMTP accepted the reminder for delivery; inbox delivery is not guaranteed."
      : `Reminder was not accepted by SMTP: ${result.error}`,
  });
}

async function listEmailLogs(req, res) {
  const query = req.user.role === "developer"
    ? { recipientId: req.user._id }
    : {
      $or: [
        { managerId: req.user._id },
        { recipientId: req.user._id, emailType: "manager_daily_report" },
      ],
    };
  const logs = await EmailLog.find(query)
    .select("recipientId recipientEmail managerId projectIds taskId emailType subject status scheduledDate sentAt error createdAt")
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  return res.json({ success: true, data: { logs } });
}

module.exports = { previewReminder, sendReminder, listEmailLogs };
