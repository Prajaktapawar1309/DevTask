require("dotenv").config();

const connectDatabase = require("../config/db");
const {
  runDeveloperDailyReminders,
  runManagerDailyReports,
  runDeadlineNotifications,
} = require("../jobs/reminderJob");
const mongoose = require("mongoose");

const jobRunners = {
  "developer-reminders": runDeveloperDailyReminders,
  "manager-reports": runManagerDailyReports,
  "deadline-notifications": runDeadlineNotifications,
};

async function main() {
  if (process.env.NODE_ENV !== "development") {
    throw new Error("This test command is available only when NODE_ENV=development.");
  }
  const typeArgument = process.argv.find((argument) => argument.startsWith("--type="));
  const type = typeArgument?.split("=")[1];
  if (!type || !jobRunners[type]) {
    throw new Error(`Choose --type=${Object.keys(jobRunners).join("|")}.`);
  }

  const targetArgument = process.argv.find((argument) => argument.startsWith("--target="));
  const targetId = targetArgument?.split("=")[1];
  if (process.argv.includes("--send") && ["developer-reminders", "manager-reports"].includes(type)) {
    if (!targetId || !mongoose.isValidObjectId(targetId)) {
      throw new Error("Actual test emails require --target=<test-user-id> so only one test account receives mail.");
    }
  }

  await connectDatabase();
  const dryRun = !process.argv.includes("--send");
  const options = { dryRun };
  if (type === "developer-reminders" && targetId) options.targetDeveloperId = targetId;
  if (type === "manager-reports" && targetId) options.targetManagerId = targetId;
  const results = await jobRunners[type](options);
  console.log(JSON.stringify({ type, mode: dryRun ? "preview" : "send", results }, null, 2));
}

main()
  .catch((error) => {
    console.error(`Scheduled-job test failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  });
