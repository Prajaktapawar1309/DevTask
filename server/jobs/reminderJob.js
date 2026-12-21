const cron = require("node-cron");
const Task = require("../models/Task");
const User = require("../models/User");
const { calculateDeadlineRisk } = require("../services/deadlineService");
const { buildManagerReport } = require("../services/reportService");
const {
  managerReportHtml,
  reminderHtml,
  sendTrackedEmail,
} = require("../services/emailService");
const { formatCalendarDate } = require("../utils/dateUtils");
const { createNotification } = require("../services/notificationService");

async function runDeveloperDailyReminders({ dryRun = false, targetDeveloperId } = {}) {
  const reportDate = formatCalendarDate(new Date());
  const taskFilter = { status: { $in: ["todo", "in_progress"] } };
  if (targetDeveloperId) taskFilter.assignedTo = targetDeveloperId;
  const tasks = await Task.find(taskFilter)
    .populate("assignedTo", "name email role")
    .populate("projectId", "projectName")
    .sort({ dueDate: 1 })
    .lean();
  const groups = new Map();
  for (const task of tasks) {
    const developer = task.assignedTo;
    if (!developer || developer.role !== "developer") continue;
    if (!groups.has(developer._id.toString())) groups.set(developer._id.toString(), { developer, tasks: [] });
    groups.get(developer._id.toString()).tasks.push(task);
  }

  const results = [];
  for (const { developer, tasks: developerTasks } of groups.values()) {
    if (dryRun) {
      results.push({ recipientId: developer._id.toString(), status: "preview", incompleteTasks: developerTasks.length });
      continue;
    }
    const deduplicationKey = `developer-daily:${developer._id}:${reportDate}`;
    const result = await sendTrackedEmail({
      recipientId: developer._id,
      recipientEmail: developer.email,
      projectIds: [...new Set(developerTasks.map((task) => task.projectId?._id?.toString()).filter(Boolean))],
      emailType: "developer_daily_reminder",
      subject: "DevTask | Your Daily Task Summary",
      html: reminderHtml({ developerName: developer.name, tasks: developerTasks, isDaily: true }),
      scheduledDate: reportDate,
      deduplicationKey,
    });
    results.push({ recipientId: developer._id.toString(), status: result.status });
    if (result.status === "smtp_accepted" || result.status === "failed") {
      await createNotification({
        recipientId: developer._id,
        type: "daily_reminder_result",
        message: result.status === "smtp_accepted"
          ? "Your daily task summary was accepted by SMTP."
          : "Your daily task summary could not be sent. Check the email history.",
        deduplicationKey: `developer-reminder-notification:${developer._id}:${reportDate}`,
      });
    }
  }
  return results;
}

async function runManagerDailyReports({ dryRun = false, targetManagerId } = {}) {
  const reportDate = formatCalendarDate(new Date());
  const managerFilter = { role: "manager" };
  if (targetManagerId) managerFilter._id = targetManagerId;
  const managers = await User.find(managerFilter).select("name email");
  const results = [];
  for (const manager of managers) {
    const report = await buildManagerReport(manager);
    if (dryRun) {
      results.push({ managerId: manager._id.toString(), status: "preview", summary: report.summary });
      continue;
    }
    const deduplicationKey = `manager-report:${manager._id}:${reportDate}`;
    const result = await sendTrackedEmail({
      recipientId: manager._id,
      recipientEmail: manager.email,
      managerId: manager._id,
      projectIds: report.projectIds,
      emailType: "manager_daily_report",
      subject: "DevTask | Daily Project Management Report",
      html: managerReportHtml({
        managerName: manager.name,
        reportDate: report.reportDate,
        summary: report.summary,
        projects: report.projects,
        workload: report.workload,
        tasks: report.urgentTasks,
      }),
      scheduledDate: reportDate,
      deduplicationKey,
    });
    results.push({ managerId: manager._id.toString(), status: result.status });
    if (result.status === "smtp_accepted" || result.status === "failed") {
      await createNotification({
        recipientId: manager._id,
        type: "daily_report_result",
        message: result.status === "smtp_accepted"
          ? "Your daily project report was accepted by SMTP."
          : "Your daily project report could not be sent. Check the email history.",
        deduplicationKey: `manager-report-notification:${manager._id}:${reportDate}`,
      });
    }
  }
  return results;
}

async function runDeadlineNotifications({ dryRun = false } = {}) {
  const date = formatCalendarDate(new Date());
  const results = [];
  const tasks = await Task.find({ status: { $in: ["todo", "in_progress"] } })
    .populate("assignedTo", "name role")
    .populate("projectId", "projectName ownerId")
    .lean();
  for (const task of tasks) {
    if (!task.assignedTo || !task.projectId) continue;
    const risk = calculateDeadlineRisk(task);
    if (!["OVERDUE", "DUE_TODAY", "DUE_SOON"].includes(risk.category)) continue;
    if (dryRun) {
      results.push({ taskId: task._id.toString(), status: risk.category });
      continue;
    }
    const message = risk.category === "OVERDUE"
      ? `"${task.title}" is overdue.`
      : risk.category === "DUE_TODAY"
        ? `"${task.title}" is due today.`
        : `"${task.title}" is due in ${risk.daysRemaining} day${risk.daysRemaining === 1 ? "" : "s"}.`;
    const key = `${task._id}:${risk.category}:${date}`;
    await createNotification({
      recipientId: task.assignedTo._id,
      taskId: task._id,
      projectId: task.projectId._id,
      type: `deadline_${risk.category.toLowerCase()}`,
      message,
      deduplicationKey: `developer-deadline:${key}`,
    });
    await createNotification({
      recipientId: task.projectId.ownerId,
      taskId: task._id,
      projectId: task.projectId._id,
      type: `deadline_${risk.category.toLowerCase()}`,
      message: `${task.assignedTo.name}: ${message}`,
      deduplicationKey: `manager-deadline:${key}`,
    });
  }
  return results;
}

function startReminderJobs() {
  const schedule = process.env.REMINDER_CRON || "0 9 * * *";
  const timezone = process.env.APP_TIMEZONE || "Asia/Kolkata";
  cron.schedule(schedule, () => {
    runDeveloperDailyReminders().catch((error) => console.error("Developer reminder job failed:", error.message));
  }, { timezone });
  cron.schedule(schedule, () => {
    runManagerDailyReports().catch((error) => console.error("Manager report job failed:", error.message));
  }, { timezone });
  cron.schedule(schedule, () => {
    runDeadlineNotifications().catch((error) => console.error("Deadline notification job failed:", error.message));
  }, { timezone });
  console.log(`Daily email jobs scheduled at "${schedule}" (${timezone}).`);
}

module.exports = { runDeveloperDailyReminders, runManagerDailyReports, runDeadlineNotifications, startReminderJobs };
