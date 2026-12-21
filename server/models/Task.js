const mongoose = require("mongoose");
const { DESIGNATIONS, TASK_PRIORITIES, TASK_STATUSES } = require("../utils/constants");

const taskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 160,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 5000,
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      index: true,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    requiredDesignation: {
      type: String,
      enum: DESIGNATIONS,
      default: null,
    },
    priority: {
      type: String,
      enum: TASK_PRIORITIES,
      required: true,
      default: "medium",
      index: true,
    },
    status: {
      type: String,
      enum: TASK_STATUSES,
      required: true,
      default: "todo",
      index: true,
    },
    dueDate: {
      type: Date,
      required: true,
      index: true,
    },
  },
  { timestamps: true },
);

taskSchema.index({ projectId: 1, status: 1 });
taskSchema.index({ assignedTo: 1, status: 1, dueDate: 1 });

module.exports = mongoose.model("Task", taskSchema);
