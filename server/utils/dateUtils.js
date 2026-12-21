const APP_TIMEZONE = process.env.APP_TIMEZONE || "Asia/Kolkata";

function isCalendarDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T12:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function dateOnlyToStoredDate(value) {
  if (!isCalendarDate(value)) return null;
  return new Date(`${value}T00:00:00+05:30`);
}

function formatCalendarDate(value) {
  if (!value) return null;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value instanceof Date ? value : new Date(value));
  const dateParts = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]));
  return `${dateParts.year}-${dateParts.month}-${dateParts.day}`;
}

module.exports = { APP_TIMEZONE, isCalendarDate, dateOnlyToStoredDate, formatCalendarDate };
