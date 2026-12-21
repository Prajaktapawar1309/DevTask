const mongoose = require("mongoose");

const emailLogSchema = new mongoose.Schema(
  {
    recipientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    recipientEmail: { type: String, required: true, lowercase: true, trim: true },
    managerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    projectIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Project" }],
    taskId: { type: mongoose.Schema.Types.ObjectId, ref: "Task", default: null },
    emailType: {
      type: String,
      required: true,
      enum: [
        "task_assignment",
        "task_reassignment",
        "developer_daily_reminder",
        "manager_daily_report",
        "manual_reminder",
      ],
    },
    subject: { type: String, required: true, maxlength: 200 },
    status: { type: String, required: true, enum: ["pending", "smtp_accepted", "failed"] },
    scheduledDate: { type: String, default: null },
    sentAt: { type: Date, default: null },
    error: { type: String, default: null, maxlength: 1000 },
    deduplicationKey: { type: String, default: undefined },
  },
  { timestamps: true },
);

emailLogSchema.index({ deduplicationKey: 1 }, { unique: true, sparse: true });
emailLogSchema.index({ recipientId: 1, createdAt: -1 });

module.exports = mongoose.model("EmailLog", emailLogSchema);
