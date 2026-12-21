const { body } = require("express-validator");
const { DESIGNATIONS, TASK_PRIORITIES, TASK_STATUSES } = require("../utils/constants");
const { isCalendarDate } = require("../utils/dateUtils");

const taskFields = ["title", "description", "projectId", "assignedTo", "requiredDesignation", "priority", "status", "dueDate"];

const createTaskValidators = [
  body("title").trim().isLength({ min: 2, max: 160 }).withMessage("Task title must be 2–160 characters."),
  body("description").trim().isLength({ max: 5000 }).withMessage("Description must be at most 5,000 characters."),
  body("projectId").isMongoId().withMessage("Choose a valid project."),
  body("assignedTo").isMongoId().withMessage("Choose a valid developer."),
  body("requiredDesignation").optional({ values: "falsy" }).isIn(DESIGNATIONS).withMessage("Choose a valid designation."),
  body("priority").optional().isIn(TASK_PRIORITIES).withMessage("Choose a valid priority."),
  body("status").optional().isIn(TASK_STATUSES).withMessage("Choose a valid status."),
  body("dueDate").custom(isCalendarDate).withMessage("Choose a valid due date."),
  body().custom((value) => Object.keys(value).every((key) => taskFields.includes(key)))
    .withMessage("The request contains unsupported task fields."),
];

const updateTaskValidators = [
  body("title").optional().trim().isLength({ min: 2, max: 160 }).withMessage("Task title must be 2–160 characters."),
  body("description").optional().trim().isLength({ max: 5000 }).withMessage("Description must be at most 5,000 characters."),
  body("projectId").optional().isMongoId().withMessage("Choose a valid project."),
  body("assignedTo").optional().isMongoId().withMessage("Choose a valid developer."),
  body("requiredDesignation").optional({ values: "falsy" }).isIn(DESIGNATIONS).withMessage("Choose a valid designation."),
  body("priority").optional().isIn(TASK_PRIORITIES).withMessage("Choose a valid priority."),
  body("status").optional().isIn(TASK_STATUSES).withMessage("Choose a valid status."),
  body("dueDate").optional().custom(isCalendarDate).withMessage("Choose a valid due date."),
  body().custom((value) => Object.keys(value).length > 0 && Object.keys(value).every((key) => taskFields.includes(key)))
    .withMessage("Provide supported task fields only."),
];

const statusValidators = [
  body("status").isIn(TASK_STATUSES).withMessage("Choose a valid task status."),
  body().custom((value) => Object.keys(value).length === 1 && Object.keys(value)[0] === "status")
    .withMessage("Only task status can be changed here."),
];

module.exports = { createTaskValidators, updateTaskValidators, statusValidators };
