const Project = require("../models/Project");
const Task = require("../models/Task");
const { calculateDeadlineRisk } = require("./deadlineService");
const { formatCalendarDate } = require("../utils/dateUtils");

async function buildManagerReport(manager) {
  const projects = await Project.find({ ownerId: manager._id })
    .populate("members", "name designation")
    .sort({ projectName: 1 })
    .lean();
  const projectIds = projects.map((project) => project._id);
  const tasks = projectIds.length
    ? await Task.find({ projectId: { $in: projectIds } })
      .populate("projectId", "projectName")
      .populate("assignedTo", "name email designation")
      .sort({ dueDate: 1 })
      .lean()
    : [];
  const incomplete = tasks.filter((task) => task.status !== "completed");
  const riskByTask = new Map(tasks.map((task) => [task._id.toString(), calculateDeadlineRisk(task)]));
  const uniqueDevelopers = new Map();
  for (const project of projects) {
    for (const member of project.members) uniqueDevelopers.set(member._id.toString(), member);
  }
  const workload = new Map();
  for (const task of incomplete) {
    const developer = task.assignedTo;
    if (!developer) continue;
    const id = developer._id.toString();
    if (!workload.has(id)) {
      workload.set(id, {
        id,
        name: developer.name,
        designation: developer.designation,
        incompleteTasks: 0,
        overdueTasks: 0,
      });
    }
    const item = workload.get(id);
    item.incompleteTasks += 1;
    if (riskByTask.get(task._id.toString()).category === "OVERDUE") item.overdueTasks += 1;
  }
  const projectSummaries = projects.map((project) => {
    const projectTasks = tasks.filter((task) => task.projectId?._id.equals(project._id));
    const completed = projectTasks.filter((task) => task.status === "completed").length;
    return {
      projectName: project.projectName,
      totalTasks: projectTasks.length,
      totalDevelopers: project.members.length,
      progressPercent: projectTasks.length ? Math.round((completed / projectTasks.length) * 100) : 0,
    };
  });
  const riskValues = incomplete.map((task) => riskByTask.get(task._id.toString()));
  const urgentTasks = incomplete.filter((task) => {
    const risk = riskByTask.get(task._id.toString()).category;
    return risk === "OVERDUE" || risk === "DUE_TODAY" || (task.priority === "high" && risk === "DUE_SOON");
  }).slice(0, 30);

  return {
    reportDate: formatCalendarDate(new Date()),
    projectIds,
    projects: projectSummaries,
    workload: [...workload.values()].sort((a, b) => b.incompleteTasks - a.incompleteTasks),
    urgentTasks,
    summary: {
      totalProjects: projects.length,
      totalDevelopers: uniqueDevelopers.size,
      totalTasks: tasks.length,
      completedTasks: tasks.length - incomplete.length,
      incompleteTasks: incomplete.length,
      overdueTasks: riskValues.filter((risk) => risk.category === "OVERDUE").length,
      dueTodayTasks: riskValues.filter((risk) => risk.category === "DUE_TODAY").length,
      highPriorityTasks: incomplete.filter((task) => task.priority === "high").length,
    },
  };
}

module.exports = { buildManagerReport };
