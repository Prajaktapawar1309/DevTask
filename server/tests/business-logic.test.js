const test = require("node:test");
const assert = require("node:assert/strict");
const { calculateDeadlineRisk } = require("../services/deadlineService");
const { dateOnlyToStoredDate, formatCalendarDate } = require("../utils/dateUtils");
const { buildRecommendation } = require("../services/workloadService");

const istToday = "2026-12-19";

function taskFor(date, status = "todo") {
  return { status, dueDate: dateOnlyToStoredDate(date) };
}

test("deadline risk uses calendar-day boundaries in Asia/Kolkata", () => {
  assert.deepEqual(calculateDeadlineRisk(taskFor("2026-12-18"), istToday), { category: "OVERDUE", daysRemaining: -1 });
  assert.deepEqual(calculateDeadlineRisk(taskFor("2026-12-19"), istToday), { category: "DUE_TODAY", daysRemaining: 0 });
  assert.deepEqual(calculateDeadlineRisk(taskFor("2026-12-20"), istToday), { category: "DUE_SOON", daysRemaining: 1 });
  assert.deepEqual(calculateDeadlineRisk(taskFor("2026-12-21"), istToday), { category: "DUE_SOON", daysRemaining: 2 });
  assert.deepEqual(calculateDeadlineRisk(taskFor("2026-12-22"), istToday), { category: "ON_TRACK", daysRemaining: 3 });
  assert.equal(formatCalendarDate(dateOnlyToStoredDate(istToday)), istToday);
});

test("completed tasks are neutral regardless of their due date", () => {
  assert.deepEqual(calculateDeadlineRisk(taskFor("2026-12-01", "completed"), istToday), {
    category: "COMPLETED",
    daysRemaining: null,
  });
});

test("workload recommendation selects the lowest incomplete count and resolves ties by name", () => {
  const result = buildRecommendation("project-1", "Backend Developer", [
    { id: "a", name: "Aria", designation: "Backend Developer", incompleteTaskCount: 5 },
    { id: "b", name: "Zoe", designation: "Backend Developer", incompleteTaskCount: 2 },
    { id: "c", name: "Mira", designation: "Backend Developer", incompleteTaskCount: 2 },
  ]);
  assert.equal(result.recommendedDeveloper.name, "Mira");
  assert.deepEqual(result.tiedDevelopers.map((developer) => developer.name), ["Mira", "Zoe"]);
  assert.match(result.explanation, /tied/);
});

test("workload recommendation reports no eligible developers without fabricating an assignee", () => {
  const result = buildRecommendation("project-1", "QA Tester", []);
  assert.equal(result.recommendedDeveloper, null);
  assert.deepEqual(result.eligibleDevelopers, []);
});
