const Project = require("../models/Project");
const Task = require("../models/Task");
const User = require("../models/User");
const httpError = require("../utils/httpError");

function buildRecommendation(projectId, designation, developers) {
  const eligibleDevelopers = [...developers].sort(
    (a, b) => a.incompleteTaskCount - b.incompleteTaskCount || a.name.localeCompare(b.name),
  );
  if (eligibleDevelopers.length === 0) {
    return {
      projectId: projectId.toString(),
      designation: designation || null,
      eligibleDevelopers: [],
      recommendedDeveloper: null,
      tiedDevelopers: [],
      explanation: "No project members match the selected designation.",
    };
  }

  const minimum = eligibleDevelopers[0].incompleteTaskCount;
  const tiedDevelopers = eligibleDevelopers.filter((member) => member.incompleteTaskCount === minimum);
  const recommendedDeveloper = tiedDevelopers[0];
  return {
    projectId: projectId.toString(),
    designation: designation || null,
    eligibleDevelopers,
    recommendedDeveloper,
    tiedDevelopers,
    explanation: tiedDevelopers.length > 1
      ? `${tiedDevelopers.map((member) => member.name).join(", ")} are tied for the lowest incomplete-task count (${minimum}). The first name alphabetically is shown as the default recommendation.`
      : `${recommendedDeveloper.name} has the lowest current incomplete-task count (${minimum}) among eligible developers.`,
  };
}

async function getProjectWorkload(projectId, managerId, designation) {
  const project = await Project.findOne({ _id: projectId, ownerId: managerId })
    .populate("members", "name email designation role createdAt");
  if (!project) throw httpError(404, "Project not found.");

  const eligible = project.members.filter((member) => (
    member.role === "developer" && (!designation || member.designation === designation)
  ));
  const workloads = await Task.aggregate([
    {
      $match: {
        projectId: project._id,
        assignedTo: { $in: eligible.map((member) => member._id) },
        status: { $in: ["todo", "in_progress"] },
      },
    },
    { $group: { _id: "$assignedTo", incompleteTaskCount: { $sum: 1 } } },
  ]);
  const countByDeveloper = new Map(workloads.map((item) => [item._id.toString(), item.incompleteTaskCount]));
  const eligibleDevelopers = eligible
    .map((member) => ({
      id: member._id.toString(),
      name: member.name,
      email: member.email,
      designation: member.designation,
      incompleteTaskCount: countByDeveloper.get(member._id.toString()) || 0,
    }));
  return buildRecommendation(project._id, designation, eligibleDevelopers);
}

async function getDeveloperWorkload(developerIds, projectIds) {
  if (!developerIds.length || !projectIds.length) return new Map();
  const counts = await Task.aggregate([
    {
      $match: {
        assignedTo: { $in: developerIds },
        projectId: { $in: projectIds },
        status: { $in: ["todo", "in_progress"] },
      },
    },
    { $group: { _id: "$assignedTo", incompleteTaskCount: { $sum: 1 } } },
  ]);
  return new Map(counts.map((item) => [item._id.toString(), item.incompleteTaskCount]));
}

async function findEligibleDevelopers(projectId, managerId, designation) {
  const project = await Project.findOne({ _id: projectId, ownerId: managerId }).select("members");
  if (!project) throw httpError(404, "Project not found.");
  return User.find({
    _id: { $in: project.members },
    role: "developer",
    ...(designation ? { designation } : {}),
  }).select("name email designation");
}

module.exports = { getProjectWorkload, getDeveloperWorkload, findEligibleDevelopers, buildRecommendation };
