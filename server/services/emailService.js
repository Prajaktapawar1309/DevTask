const nodemailer = require("nodemailer");
const EmailLog = require("../models/EmailLog");
const { formatCalendarDate } = require("../utils/dateUtils");
const { withDeadlineRisk } = require("./deadlineService");

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function getTransporter() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) return null;

  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
    requireTLS: Number(SMTP_PORT) !== 465,
  });
}

function renderTaskTable(tasks) {
  const rows = tasks.map((task) => {
    const taskWithRisk = withDeadlineRisk(task);
    const risk = taskWithRisk.deadlineRisk.replaceAll("_", " ");
    const urgent = ["OVERDUE", "DUE TODAY"].includes(risk);
    return `<tr>
      <td style="padding:10px;border-bottom:1px solid #e8eaf2">${escapeHtml(task.title)}</td>
      <td style="padding:10px;border-bottom:1px solid #e8eaf2">${escapeHtml(task.projectName || task.projectId?.projectName || "")}</td>
      <td style="padding:10px;border-bottom:1px solid #e8eaf2">${escapeHtml(task.priority)}</td>
      <td style="padding:10px;border-bottom:1px solid #e8eaf2">${escapeHtml(formatCalendarDate(task.dueDate))}</td>
      <td style="padding:10px;border-bottom:1px solid #e8eaf2">${escapeHtml(task.status.replaceAll("_", " "))}</td>
      <td style="padding:10px;border-bottom:1px solid #e8eaf2;color:${urgent ? "#b42318" : "#475467"};font-weight:600">${escapeHtml(risk)}</td>
    </tr>`;
  }).join("");

  return `<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font:13px Arial,sans-serif;color:#252545">
    <thead><tr style="background:#f5f7fc;text-align:left">
      <th style="padding:10px">Task</th><th style="padding:10px">Project</th><th style="padding:10px">Priority</th>
      <th style="padding:10px">Due date</th><th style="padding:10px">Status</th><th style="padding:10px">Deadline risk</th>
    </tr></thead><tbody>${rows}</tbody></table></div>`;
}

function renderEmailFrame({ eyebrow, title, greeting, summary, content }) {
  return `<!doctype html><html><body style="margin:0;padding:24px;background:#f5f7fc;font-family:Arial,sans-serif;color:#252545">
    <div style="max-width:760px;margin:0 auto;background:#fff;border:1px solid #e8eaf2;border-radius:14px;overflow:hidden">
      <div style="padding:22px 28px;background:#1e1b4b;color:#fff"><div style="font-size:11px;letter-spacing:1.5px;color:#c7c7ed">${escapeHtml(eyebrow)}</div><h1 style="margin:10px 0 0;font-size:22px">${escapeHtml(title)}</h1></div>
      <div style="padding:26px 28px"><p style="font-size:15px;font-weight:600">${escapeHtml(greeting)}</p>
        <p style="color:#56576b;font-size:13px;line-height:1.6">${escapeHtml(summary)}</p>
        ${content}
        <p style="margin-top:26px;color:#77788c;font-size:12px">DevTask · Team operations</p>
      </div>
    </div></body></html>`;
}

function taskAssignmentHtml({ developerName, managerName, projectName, task }) {
  const info = [
    ["Project", projectName],
    ["Priority", task.priority],
    ["Due date", formatCalendarDate(task.dueDate)],
    ["Status", task.status.replaceAll("_", " ")],
  ].map(([label, value]) => `<p style="margin:8px 0;font-size:13px"><strong>${label}:</strong> ${escapeHtml(value)}</p>`).join("");
  return renderEmailFrame({
    eyebrow: "NEW TASK ASSIGNMENT",
    title: task.title,
    greeting: `Hello ${developerName},`,
    summary: `${managerName} assigned you a task. Here are the details:`,
    content: `<div style="padding:16px;border:1px solid #e8eaf2;border-radius:10px;background:#fafaff">
      <p style="font-size:13px;line-height:1.6">${escapeHtml(task.description)}</p>${info}</div>`,
  });
}

function reminderHtml({ developerName, tasks, managerName, isDaily = false }) {
  const total = tasks.length;
  const high = tasks.filter((task) => task.priority === "high").length;
  const risks = tasks.map((task) => withDeadlineRisk(task).deadlineRisk);
  const overdue = risks.filter((risk) => risk === "OVERDUE").length;
  const dueToday = risks.filter((risk) => risk === "DUE_TODAY").length;
  const summary = `${total} incomplete task${total === 1 ? "" : "s"} · ${high} high priority · ${overdue} overdue · ${dueToday} due today.`;
  const greeting = isDaily ? `Good morning, ${developerName}!` : `Hello ${developerName},`;
  const intro = isDaily ? `Here is your personalized task summary for ${formatCalendarDate(new Date())}.` : `${managerName} sent you a task reminder.`;
  return renderEmailFrame({
    eyebrow: isDaily ? "YOUR DAILY TASK SUMMARY" : "PROJECT MANAGER REMINDER",
    title: isDaily ? "Your work for today" : "A reminder about your tasks",
    greeting,
    summary: `${intro} ${summary}`,
    content: total ? renderTaskTable(tasks) : "<p>You have no incomplete tasks right now.</p>",
  });
}

function managerReportHtml({ managerName, reportDate, summary, projects, workload, tasks }) {
  const projectRows = projects.map((project) => `<tr>
    <td style="padding:9px;border-bottom:1px solid #e8eaf2">${escapeHtml(project.projectName)}</td>
    <td style="padding:9px;border-bottom:1px solid #e8eaf2">${project.progressPercent}%</td>
    <td style="padding:9px;border-bottom:1px solid #e8eaf2">${project.totalTasks}</td>
    <td style="padding:9px;border-bottom:1px solid #e8eaf2">${project.totalDevelopers}</td>
  </tr>`).join("");
  const projectTable = `<h2 style="margin:24px 0 10px;font-size:15px">Project progress</h2><table style="width:100%;border-collapse:collapse;font:12px Arial,sans-serif;text-align:left">
    <thead><tr style="background:#f5f7fc"><th style="padding:9px">Project</th><th style="padding:9px">Complete</th><th style="padding:9px">Tasks</th><th style="padding:9px">Developers</th></tr></thead><tbody>${projectRows}</tbody></table>`;
  const workloadRows = workload.map((developer) => `<tr>
    <td style="padding:9px;border-bottom:1px solid #e8eaf2">${escapeHtml(developer.name)}</td>
    <td style="padding:9px;border-bottom:1px solid #e8eaf2">${escapeHtml(developer.designation || "")}</td>
    <td style="padding:9px;border-bottom:1px solid #e8eaf2">${developer.incompleteTasks}</td>
    <td style="padding:9px;border-bottom:1px solid #e8eaf2">${developer.overdueTasks}</td>
  </tr>`).join("");
  const workloadTable = `<h2 style="margin:24px 0 10px;font-size:15px">Developer workload</h2><table style="width:100%;border-collapse:collapse;font:12px Arial,sans-serif;text-align:left">
    <thead><tr style="background:#f5f7fc"><th style="padding:9px">Developer</th><th style="padding:9px">Designation</th><th style="padding:9px">Incomplete</th><th style="padding:9px">Overdue</th></tr></thead><tbody>${workloadRows}</tbody></table>`;
  return renderEmailFrame({
    eyebrow: "DAILY MANAGEMENT REPORT",
    title: `Your project overview · ${reportDate}`,
    greeting: `Good morning, ${managerName}!`,
    summary: `You have ${summary.totalProjects} projects, ${summary.totalDevelopers} developers, and ${summary.incompleteTasks} incomplete tasks. ${summary.overdueTasks} are overdue, ${summary.dueTodayTasks} are due today, and ${summary.highPriorityTasks} incomplete tasks are high priority.`,
    content: `${projectTable}${workloadTable}<h2 style="margin:24px 0 10px;font-size:15px">Tasks needing attention</h2>${tasks.length ? renderTaskTable(tasks) : "<p>No urgent tasks today.</p>"}`,
  });
}

async function sendTrackedEmail({
  recipientId,
  recipientEmail,
  managerId = null,
  projectIds = [],
  taskId = null,
  emailType,
  subject,
  html,
  scheduledDate = null,
  deduplicationKey = null,
}) {
  if (deduplicationKey) {
    const existing = await EmailLog.findOne({ deduplicationKey });
    if (existing) return { status: "duplicate", log: existing };
  }

  let log;
  try {
    log = await EmailLog.create({
      recipientId,
      recipientEmail,
      managerId,
      projectIds,
      taskId,
      emailType,
      subject,
      status: "pending",
      scheduledDate,
      deduplicationKey: deduplicationKey || undefined,
    });
  } catch (error) {
    if (error.code === 11000 && deduplicationKey) {
      const existing = await EmailLog.findOne({ deduplicationKey });
      if (existing) return { status: "duplicate", log: existing };
    }
    throw error;
  }

  try {
    const transporter = getTransporter();
    if (!transporter) throw new Error("SMTP is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS.");
    const info = await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: recipientEmail,
      subject,
      html,
    });
    log.status = "smtp_accepted";
    log.sentAt = new Date();
    await log.save();
    return { status: "smtp_accepted", messageId: info.messageId, log };
  } catch (error) {
    log.status = "failed";
    log.error = error.message.slice(0, 1000);
    await log.save();
    return { status: "failed", error: log.error, log };
  }
}

module.exports = {
  escapeHtml,
  renderTaskTable,
  taskAssignmentHtml,
  reminderHtml,
  managerReportHtml,
  sendTrackedEmail,
};
