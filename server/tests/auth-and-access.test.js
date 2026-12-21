const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const app = require("../app");
const User = require("../models/User");

test("user passwords are excluded from default MongoDB queries and roles cannot be changed", () => {
  assert.equal(User.schema.path("password").options.select, false);
  assert.equal(User.schema.path("role").options.immutable, true);
});

test("registration rejects a weak password before attempting database writes", async () => {
  const response = await request(app)
    .post("/api/auth/register")
    .send({
      name: "Test Developer",
      email: "developer@example.test",
      password: "weak",
      confirmPassword: "weak",
      role: "developer",
      designation: "Backend Developer",
    })
    .expect(400);

  assert.equal(response.body.success, false);
  assert.match(response.body.errors[0].message, /uppercase/i);
});

test("registration rejects a missing developer designation", async () => {
  const response = await request(app)
    .post("/api/auth/register")
    .send({
      name: "Test Developer",
      email: "developer@example.test",
      password: "StrongPass1!",
      confirmPassword: "StrongPass1!",
      role: "developer",
    })
    .expect(400);

  assert.equal(response.body.success, false);
  assert.match(response.body.errors[0].message, /designation/i);
});

test("protected project and task APIs reject unauthenticated requests", async () => {
  await request(app).get("/api/projects").expect(401);
  await request(app).get("/api/tasks").expect(401);
  await request(app).get("/api/auth/me").expect(401);
});

test("health reports the disconnected database instead of a false-ready state", async () => {
  const response = await request(app).get("/api/health").expect(503);
  assert.equal(response.body.data.database, "disconnected");
});
