const Notification = require("../models/Notification");
const Project = require("../models/Project");
const Task = require("../models/Task");
const { calculateDeadlineRisk } = require("../services/deadlineService");

function countByStatus(tasks) {
  return {
    todo: tasks.filter((task) => task.status === "todo").length,
    inProgress: tasks.filter((task) => task.status === "in_progress").length,
    completed: tasks.filter((task) => task.status === "completed").length,
  };
}

function sortUrgent(tasks) {
  return tasks.map((task) => ({ ...task, ...calculateDeadlineRisk(task) }))
    .filter((task) => ["OVERDUE", "DUE_TODAY", "DUE_SOON"].includes(task.category))
    .sort((a, b) => a.daysRemaining - b.daysRemaining || (a.priority === "high" ? -1 : 1))
    .slice(0, 8);
}

function taskView(task, isManager) {
  const risk = calculateDeadlineRisk(task);
  return {
    id: task._id.toString(),
    title: task.title,
    description: task.description,
    projectId: task.projectId?._id?.toString(),
    projectName: task.projectId?.projectName,
    assignedTo: task.assignedTo?._id?.toString(),
    assignee: task.assignedTo ? {
      name: task.assignedTo.name,
      designation: task.assignedTo.designation,
      ...(isManager ? { email: task.assignedTo.email } : {}),
    } : null,
    priority: task.priority,
    status: task.status,
    dueDate: task.dueDate,
    deadlineRisk: risk.category,
    daysRemaining: risk.daysRemaining,
    createdAt: task.createdAt,
  };
}

async function managerDashboard(user) {
  const projects = await Project.find({ ownerId: user._id })
    .populate("members", "name designation")
    .sort({ updatedAt: -1 })
    .lean();
  const projectIds = projects.map((project) => project._id);
  const allTasks = projectIds.length
    ? await Task.find({ projectId: { $in: projectIds } })
      .populate("projectId", "projectName")
      .populate("assignedTo", "name email designation")
      .sort({ createdAt: -1 })
      .lean()
    : [];
  const statusCounts = countByStatus(allTasks);
  const taskViews = allTasks.map((task) => taskView(task, true));
  const incomplete = allTasks.filter((task) => task.status !== "completed");
  const riskCounts = incomplete.map((task) => calculateDeadlineRisk(task));
  const uniqueDevelopers = new Map();
  for (const project of projects) {
    for (const member of project.members) uniqueDevelopers.set(member._id.toString(), member);
  }

  const workloadByDeveloper = new Map();
  for (const task of incomplete) {
    const assignee = task.assignedTo;
    if (!assignee) continue;
    const id = assignee._id.toString();
    if (!workloadByDeveloper.has(id)) {
      workloadByDeveloper.set(id, { id, name: assignee.name, designation: assignee.designation, incompleteTasks: 0 });
    }
    workloadByDeveloper.get(id).incompleteTasks += 1;
  }

  const projectProgress = projects.map((project) => {
    const projectTasks = allTasks.filter((task) => task.projectId._id.equals(project._id));
    const completed = projectTasks.filter((task) => task.status === "completed").length;
    return {
      id: project._id.toString(),
      projectName: project.projectName,
      totalTasks: projectTasks.length,
      completedTasks: completed,
      progressPercent: projectTasks.length ? Math.round((completed / projectTasks.length) * 100) : 0,
    };
  });
  const notifications = await Notification.find({ recipientId: user._id }).sort({ createdAt: -1 }).limit(5).lean();

  return {
    role: "manager",
    name: user.name,
    stats: {
      totalProjects: projects.length,
      totalDevelopers: uniqueDevelopers.size,
      totalTasks: allTasks.length,
      completedTasks: statusCounts.completed,
      pendingTasks: statusCounts.todo + statusCounts.inProgress,
      todoTasks: statusCounts.todo,
      inProgressTasks: statusCounts.inProgress,
      overdueTasks: riskCounts.filter((risk) => risk.category === "OVERDUE").length,
      dueTodayTasks: riskCounts.filter((risk) => risk.category === "DUE_TODAY").length,
      highPriorityTasks: incomplete.filter((task) => task.priority === "high").length,
    },
    statusDistribution: [
      { name: "To Do", value: statusCounts.todo },
      { name: "In Progress", value: statusCounts.inProgress },
      { name: "Completed", value: statusCounts.completed },
    ],
    developerWorkload: [...workloadByDeveloper.values()].sort((a, b) => b.incompleteTasks - a.incompleteTasks),
    projectProgress,
    urgentTasks: sortUrgent(allTasks).map((task) => taskView(task, true)),
    recentTasks: taskViews.slice(0, 8),
    recentProjects: projects.slice(0, 5).map((project) => ({
      id: project._id.toString(),
      projectName: project.projectName,
      memberCount: project.members.length,
    })),
    recentNotifications: notifications,
  };
}

async function developerDashboard(user) {
  const projects = await Project.find({ members: user._id })
    .select("projectName description members")
    .sort({ updatedAt: -1 })
    .lean();
  const projectIds = projects.map((project) => project._id);
  const tasks = await Task.find({ assignedTo: user._id, projectId: { $in: projectIds } })
    .populate("projectId", "projectName")
    .populate("assignedTo", "name designation")
    .sort({ createdAt: -1 })
    .lean();
  const projectTaskCounts = projectIds.length
    ? await Task.aggregate([
      { $match: { projectId: { $in: projectIds } } },
      {
        $group: {
          _id: "$projectId",
          total: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] } },
        },
      },
    ])
    : [];
  const progressByProject = new Map(projectTaskCounts.map((item) => [item._id.toString(), item]));
  const statusCounts = countByStatus(tasks);
  const incomplete = tasks.filter((task) => task.status !== "completed");
  const risks = incomplete.map((task) => calculateDeadlineRisk(task));
  const notifications = await Notification.find({ recipientId: user._id }).sort({ createdAt: -1 }).limit(5).lean();

  return {
    role: "developer",
    name: user.name,
    designation: user.designation,
    stats: {
      totalProjects: projects.length,
      totalTasks: tasks.length,
      completedTasks: statusCounts.completed,
      pendingTasks: statusCounts.todo + statusCounts.inProgress,
      todoTasks: statusCounts.todo,
      inProgressTasks: statusCounts.inProgress,
      overdueTasks: risks.filter((risk) => risk.category === "OVERDUE").length,
      dueTodayTasks: risks.filter((risk) => risk.category === "DUE_TODAY").length,
      highPriorityTasks: incomplete.filter((task) => task.priority === "high").length,
    },
    statusDistribution: [
      { name: "To Do", value: statusCounts.todo },
      { name: "In Progress", value: statusCounts.inProgress },
      { name: "Completed", value: statusCounts.completed },
    ],
    projectProgress: projects.map((project) => {
      const progress = progressByProject.get(project._id.toString());
      const total = progress?.total || 0;
      const completed = progress?.completed || 0;
      return {
        id: project._id.toString(),
        projectName: project.projectName,
        totalTasks: total,
        completedTasks: completed,
        progressPercent: total ? Math.round((completed / total) * 100) : 0,
      };
    }),
    urgentTasks: sortUrgent(tasks).map((task) => taskView(task, false)),
    recentTasks: tasks.slice(0, 8).map((task) => taskView(task, false)),
    recentProjects: projects.slice(0, 5).map((project) => ({ id: project._id.toString(), projectName: project.projectName })),
    recentNotifications: notifications,
  };
}

async function getDashboard(req, res) {
  const data = req.user.role === "manager"
    ? await managerDashboard(req.user)
    : await developerDashboard(req.user);
  return res.json({ success: true, data });
}

module.exports = { getDashboard, managerDashboard, developerDashboard };
