const { body } = require("express-validator");
const { DESIGNATIONS } = require("../utils/constants");

const passwordRule = body("password")
  .isString()
  .withMessage("Password is required.")
  .bail()
  .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{8,128}$/)
  .withMessage("Use 8–128 characters with uppercase, lowercase, a number, and a symbol.");

const registerValidators = [
  body("name").trim().isLength({ min: 2, max: 80 }).withMessage("Enter a name between 2 and 80 characters."),
  body("email").trim().isEmail().withMessage("Enter a valid email address.").bail().normalizeEmail(),
  passwordRule,
  body("role").isIn(["manager", "developer"]).withMessage("Choose a valid account role."),
  body("designation")
    .if(body("role").equals("developer"))
    .isIn(DESIGNATIONS)
    .withMessage("Choose a technical designation."),
  body("designation")
    .if(body("role").equals("manager"))
    .custom((value) => value === undefined || value === "")
    .withMessage("Managers do not have a developer designation."),
  body("confirmPassword")
    .custom((value, { req }) => value === req.body.password)
    .withMessage("Passwords do not match."),
];

const loginValidators = [
  body("email").trim().isEmail().withMessage("Enter a valid email address.").bail().normalizeEmail(),
  body("password").isString().notEmpty().withMessage("Password is required."),
];

const profileValidators = [
  body("name").optional().trim().isLength({ min: 2, max: 80 }).withMessage("Enter a name between 2 and 80 characters."),
  body("designation")
    .optional()
    .isIn(DESIGNATIONS)
    .withMessage("Choose a valid technical designation."),
  body().custom((value) => Object.keys(value).every((key) => ["name", "designation"].includes(key)))
    .withMessage("Only name and designation can be updated here."),
];

module.exports = { registerValidators, loginValidators, profileValidators };
