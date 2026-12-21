const { body } = require("express-validator");

const createProjectValidators = [
  body("projectName").trim().isLength({ min: 2, max: 100 }).withMessage("Project name must be 2–100 characters."),
  body("description").trim().isLength({ max: 2000 }).withMessage("Description must be at most 2,000 characters."),
  body().custom((value) => Object.keys(value).every((key) => ["projectName", "description"].includes(key)))
    .withMessage("Only project name and description can be set."),
];

const updateProjectValidators = [
  body("projectName").optional().trim().isLength({ min: 2, max: 100 }).withMessage("Project name must be 2–100 characters."),
  body("description").optional().trim().isLength({ max: 2000 }).withMessage("Description must be at most 2,000 characters."),
  body().custom((value) => Object.keys(value).length > 0 && Object.keys(value).every((key) => ["projectName", "description"].includes(key)))
    .withMessage("Provide project name or description only."),
];

const joinProjectValidators = [
  body("invitationCode").isString().trim().isLength({ min: 6, max: 20 }).withMessage("Enter a valid invitation code."),
  body().custom((value) => Object.keys(value).every((key) => key === "invitationCode"))
    .withMessage("Only an invitation code can be submitted."),
];

module.exports = { createProjectValidators, updateProjectValidators, joinProjectValidators };
