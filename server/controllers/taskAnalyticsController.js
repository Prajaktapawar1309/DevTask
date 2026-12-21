const mongoose = require("mongoose");
const { DESIGNATIONS } = require("../utils/constants");
const { getProjectWorkload } = require("../services/workloadService");
const { getDeadlineAlerts } = require("../services/deadlineService");
const httpError = require("../utils/httpError");

async function getWorkload(req, res) {
  if (!mongoose.isValidObjectId(req.params.projectId)) throw httpError(400, "The project identifier is invalid.");
  const { designation } = req.query;
  if (designation && !DESIGNATIONS.includes(designation)) throw httpError(400, "The designation filter is invalid.");
  const recommendation = await getProjectWorkload(req.params.projectId, req.user._id, designation);
  return res.json({ success: true, data: recommendation });
}

async function getDeadlineAlertsForUser(req, res) {
  const supportedRisks = ["COMPLETED", "OVERDUE", "DUE_TODAY", "DUE_SOON", "ON_TRACK"];
  const risk = req.query.risk ? String(req.query.risk).toUpperCase() : undefined;
  if (risk && !supportedRisks.includes(risk)) throw httpError(400, "The deadline risk filter is invalid.");
  if (req.query.projectId && !mongoose.isValidObjectId(req.query.projectId)) {
    throw httpError(400, "The project identifier is invalid.");
  }
  const tasks = await getDeadlineAlerts(req.user, { risk, projectId: req.query.projectId, q: req.query.q });
  return res.json({ success: true, data: { tasks } });
}

module.exports = { getWorkload, getDeadlineAlertsForUser };
