# DevTask API reference

Base URL: `http://localhost:5000/api` by default. Routes other than health, registration, and login require a valid Bearer JWT. Request and response bodies use JSON.

## Health and authentication

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/health` | Public | API health check |
| POST | `/auth/register` | Public | Register as manager or developer |
| POST | `/auth/login` | Public | Sign in and receive a JWT |
| GET | `/auth/me` | Authenticated | Read the current account |
| POST | `/auth/logout` | Authenticated | Invalidate the current token version |
| PATCH | `/auth/profile` | Authenticated | Update allowed profile fields |

Registration and login are rate limited. The server validates input and derives authorization from the stored account, not a client-supplied role.

## Projects

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/projects` | Authenticated | List projects visible to the current user |
| POST | `/projects` | Manager | Create a project and invitation code |
| POST | `/projects/join` | Developer | Join with an invitation code |
| GET | `/projects/:id` | Project member/owner | Read project details |
| GET | `/projects/:id/members` | Project member/owner | List project members |
| PUT | `/projects/:id` | Owning manager | Update a project |
| DELETE | `/projects/:id` | Owning manager | Delete project and related task/notification data |

## Tasks and analytics

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/tasks` | Authenticated | List accessible tasks; supports search, status, priority, project, designation, deadline-risk and sorting filters |
| POST | `/tasks` | Manager | Create and assign a task within an owned project |
| GET | `/tasks/:id` | Task's project member/owner | Read task details |
| PUT | `/tasks/:id` | Owning manager | Edit a task |
| DELETE | `/tasks/:id` | Owning manager | Delete a task |
| PATCH | `/tasks/:id/status` | Assigned developer | Change status of an assigned task |
| GET | `/tasks/workload/:projectId` | Owning manager | Read project workload and assignment recommendation |
| GET | `/tasks/deadline-alerts` | Authenticated | List visible tasks with computed deadline risk |
| GET | `/dashboard` | Authenticated | Read role-specific dashboard metrics |
| GET | `/team` | Manager | Search/filter the manager's team and project membership |

Task statuses are `todo`, `in_progress`, and `completed`. Deadline risk is computed from the task due date and current calendar date; it is not persisted as a static label.

## Reminders, email history, and notifications

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/reminders/preview` | Manager | Preview reminder content for an eligible developer |
| POST | `/reminders/send` | Manager | Send a manual reminder to an eligible developer |
| GET | `/reminders/logs` | Authenticated | Read only the caller's authorized email history |
| GET | `/notifications` | Authenticated | List the caller's persisted in-app notifications |
| PATCH | `/notifications/:id/read` | Notification owner | Mark one notification as read |
| PATCH | `/notifications/read-all` | Authenticated | Mark all caller notifications as read |

SMTP configuration is required for outbound mail. Email logs distinguish SMTP acceptance from failure; they cannot confirm inbox delivery. Scheduled email jobs are described in the repository README.
