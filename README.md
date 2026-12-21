# DevTask – Smart Workload & Deadline Management System

DevTask is a full-stack MERN application designed to simplify project management, task allocation, workload distribution, deadline monitoring, and communication between project managers and developers.

The application combines role-based access control, intelligent rule-based workload recommendations, deadline risk classification, real-time notifications, and automated email reminders in a centralized workspace.

## 1. Problem Statement

Small software development teams often face challenges such as:

- Unequal workload distribution among developers.
- Difficulty tracking project progress and task deadlines.
- Manual follow-ups for pending and overdue tasks.
- Lack of centralized communication.
- Assignment of tasks without considering developer specialization.
- Limited visibility into individual developer performance and workload.

DevTask addresses these challenges through a centralized project management platform with automated monitoring and notification features.

## 2. Proposed Solution

DevTask provides separate workspaces for managers and developers.

Managers can create projects, manage teams, assign tasks, monitor workloads, track deadlines, and send email reminders.

Developers can join projects using invitation codes, view their assigned tasks, update task progress, and receive notifications and email reminders.

The system uses rule-based recommendation and deadline classification algorithms to support better project management decisions without requiring paid AI APIs.

## 3. Key Features

### Manager Workspace

- Manager registration and secure login.
- Project creation, editing, and deletion.
- Project invitation code generation.
- Developer and team management.
- Task creation, assignment, editing, and deletion.
- Developer designation-based task allocation.
- Smart workload recommendations.
- Deadline risk monitoring.
- Project progress and dashboard analytics.
- Task search, filtering, and sorting.
- Manual email reminders with preview.
- Automated daily manager reports.
- Persistent in-app notifications.
- Email history and delivery status tracking.

### Developer Workspace

- Developer registration with technical designation.
- Secure login and profile management.
- Join projects using invitation codes.
- View assigned projects and tasks.
- Update task status:
  - To Do
  - In Progress
  - Completed
- View task priorities and deadlines.
- Receive task assignment emails.
- Receive automated daily task reminders.
- Receive real-time in-app notifications.
- Monitor individual task progress.

## 4. Unique Functionalities

### 4.1 Smart Workload Balancer

The Smart Workload Balancer recommends suitable developers based on their technical designation and current workload.

The recommendation process:

1. Identify developers belonging to the selected project.
2. Filter developers according to the required designation.
3. Count incomplete tasks assigned to each eligible developer.
4. Exclude completed tasks from workload calculations.
5. Sort developers by incomplete task count.
6. Recommend the developer with the lowest workload.

When developers have equal workloads, alphabetical name ordering provides a deterministic recommendation.

Example:

| Developer | Designation | Incomplete Tasks |
|---|---|---:|
| Developer A | Backend Developer | 3 |
| Developer B | Backend Developer | 1 |
| Developer C | Frontend Developer | 0 |

For a backend development task, Developer B is recommended because the developer has the lowest incomplete workload among eligible backend developers.

This functionality uses rule-based decision logic rather than a machine learning model.

### 4.2 Smart Deadline Risk Management

The system dynamically calculates deadline risk based on the current calendar date and task due date.

| Risk Category | Condition |
|---|---|
| Overdue | Deadline has already passed |
| Due Today | Deadline is today |
| Due Soon | Deadline is within the next two days |
| On Track | More than two days remain |
| Completed | Task has been completed |

Completed tasks are excluded from routine deadline-risk monitoring.

The application uses Asia/Kolkata as its default timezone.

### 4.3 Real-Time Notifications

Socket.IO enables authenticated real-time communication between the server and connected clients.

Notifications support task-related events and dashboard updates. Persistent in-app notifications allow users to access previously generated notifications.

### 4.4 Automated Email Management

DevTask uses Nodemailer and SMTP to support:

- Automatic task assignment emails.
- Daily personalized developer reminders.
- Daily manager reports.
- Deadline-related notifications.
- Manual email reminders.
- Email preview before manual sending.
- Email attempt history.
- Duplicate email prevention using deduplication keys.

Email attempts are recorded in MongoDB with statuses such as pending, smtp_accepted, and failed.

SMTP acceptance indicates that the mail server accepted the message; it does not guarantee inbox delivery.

## 5. Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite |
| UI and Styling | Bootstrap, Custom CSS, Lucide |
| Routing | React Router |
| Data Visualization | Recharts |
| HTTP Communication | Axios |
| Backend | Node.js, Express 5 |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcryptjs |
| Real-Time Communication | Socket.IO |
| Email Service | Nodemailer, SMTP |
| Task Scheduling | node-cron |
| Version Control | Git, GitHub |
| Development Environment | Visual Studio Code |
| AI-Assisted Development | Code0 (CodeZero) |

## 6. System Architecture

```text
          Manager / Developer
                   |
                   v
          React Web Application
                   |
         REST API / Socket.IO
                   |
                   v
          Node.js + Express
                   |
       +-----------+-----------+
       |           |           |
       v           v           v
 Authentication  Business   Notification
 Authorization    Logic       Services
       |           |           |
       +-----------+-----------+
                   |
                   v
            MongoDB Database

       node-cron --> Email Service
                         |
                         v
                     SMTP Server
```

The React frontend communicates with the Express backend through REST APIs. JWT authentication and authorization checks protect role-specific operations.

MongoDB stores users, projects, tasks, notifications, and email logs.

Socket.IO supports real-time communication, while node-cron schedules automated background jobs.

## 7. Project Structure

```text
DevTask/
├── client/
│   ├── src/
│   ├── .env.example
│   └── package.json
├── server/
│   ├── config/
│   ├── controllers/
│   ├── jobs/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── scripts/
│   ├── services/
│   ├── sockets/
│   ├── tests/
│   ├── utils/
│   ├── validators/
│   ├── .env.example
│   ├── app.js
│   ├── server.js
│   └── package.json
├── docs/
├── .gitignore
└── README.md
```

## 8. Installation and Local Setup

### Prerequisites

- Node.js 20.19+ or 22.12+
- npm
- Git
- MongoDB Atlas or a local MongoDB instance
- SMTP account for actual outbound email

MongoDB transactions used for project deletion require a replica set.

No paid AI API is required to run the application.

### Step 1: Clone the Repository

```bash
git clone https://github.com/PrajaktaPawar1309/DevTask.git
cd DevTask
```

### Step 2: Install Dependencies

```bash
npm install --prefix server
npm install --prefix client
```

### Step 3: Configure Backend Environment

Create `server/.env` using `server/.env.example` as the reference.

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_secure_random_secret
JWT_EXPIRES_IN=1d
CLIENT_URL=http://localhost:5173

SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=sender@example.com
SMTP_PASS=your_gmail_app_password
SMTP_FROM=sender@example.com

APP_TIMEZONE=Asia/Kolkata
REMINDER_CRON=0 9 * * *
NODE_ENV=development
```

Replace the placeholder values with your own configuration.

Use a unique JWT secret containing at least 32 characters.

For Gmail SMTP, enable two-step verification and generate an application-specific password.

SMTP configuration is optional for local UI and API development. Without valid SMTP configuration, email attempts are recorded as unsuccessful.

### Step 4: Configure Frontend

The default frontend configuration connects to the local backend.

If different API or Socket.IO URLs are required, create `client/.env` using `client/.env.example`.

### Step 5: Start the Backend

Open a terminal in the project root:

```bash
npm run dev --prefix server
```

### Step 6: Start the Frontend

Open another terminal:

```bash
npm run dev --prefix client
```

Open the application:

- Frontend: http://localhost:5173
- Backend: http://localhost:5000
- API Health Check: http://localhost:5000/api/health

On Windows PowerShell, use `npm.cmd` instead of `npm` if script execution is restricted.

## 9. Application Workflow

### Manager Workflow

1. Register and log in as a manager.
2. Create a project.
3. Share the project invitation code with developers.
4. View joined team members.
5. Create a task and select the required designation.
6. Review the workload recommendation.
7. Assign the task to a suitable developer.
8. Monitor task progress and deadline risks.
9. Send manual reminders when required.
10. Review project analytics and email history.

### Developer Workflow

1. Register as a developer with a technical designation.
2. Log in to the developer workspace.
3. Join a project using its invitation code.
4. View assigned tasks.
5. Update task status as work progresses.
6. Receive assignment notifications and email reminders.
7. Complete assigned tasks.

## 10. API Documentation

All backend API routes are available under `/api`.

Authenticated requests use:

```text
Authorization: Bearer <token>
```

The backend implements authentication, authorization, request validation, and role-specific project and task operations.

For detailed endpoints and role restrictions, see [API Documentation](docs/API.md).

## 11. Scheduled Background Jobs

The application supports scheduled developer reminders, manager reports, and deadline notifications.

Default configuration:

```env
REMINDER_CRON=0 9 * * *
APP_TIMEZONE=Asia/Kolkata
```

The default daily schedule runs at 9:00 AM IST while the backend server is running.

For development previews without sending actual emails:

```bash
npm run jobs:test --prefix server -- --type=developer-reminders
npm run jobs:test --prefix server -- --type=manager-reports
npm run jobs:test --prefix server -- --type=deadline-notifications
```

These commands are restricted to the development environment.

To explicitly send a test reminder or report, add:

```text
--send --target=<MongoDB-user-id>
```

Use a dedicated test account and valid SMTP configuration.

A single application scheduler instance is recommended in production to avoid duplicate cron execution.

## 12. Testing and Validation

### Manual Functional Testing

The following workflows were manually exercised during development using manager and developer test accounts.

| Test Scenario | Result |
|---|---|
| Manager registration | Passed |
| Developer registration | Passed |
| Login and authentication | Passed |
| Registration password mismatch bug resolution | Passed |
| Project creation | Passed |
| Project editing | Passed |
| Project invitation code joining | Passed |
| Developer membership visibility | Passed |
| Task creation | Passed |
| Task assignment | Passed |
| Task editing | Passed |
| Task status updates | Passed |
| Task completion | Passed |
| Smart workload recommendation | Passed |
| Overdue deadline detection | Passed |
| Due Today detection | Passed |
| Due Soon detection | Passed |
| Completed task exclusion from deadline alerts | Passed |
| Task search and filtering | Passed |
| Real-time task progress updates | Observed successfully |
| In-app notification generation | Passed |
| Manual email reminder preview | Passed |
| Manual email sending | Passed |
| Automatic task assignment email | Passed |
| Scheduled automatic email execution | Passed |
| Database persistence after server restart | Passed |
| Developer UI permission restrictions | Passed |

Scheduled email execution was tested by temporarily using a one-minute cron interval. The default daily schedule was restored after testing.

Actual email reception was observed during SMTP testing.

### Automated Tests

The repository includes server-side tests covering authentication, access behavior, workload recommendations, and deadline business rules.

Run the available tests:

```bash
npm test --prefix server
```

Build the frontend for production:

```bash
npm run build --prefix client
```

The included server tests do not require external MongoDB or SMTP credentials.

Automated test-suite and production-build results are not claimed unless independently executed and verified.

Manual functional testing and source-code review do not constitute exhaustive security or integration testing.

## 13. Code0-Assisted Development Experience

Code0 (CodeZero), integrated with Visual Studio Code, was used for focused debugging and source-code review during development.

Five development activities were performed.

### Activity 1: Registration Password Validation Bug

**Problem:** Registration returned a password mismatch error even when the password and confirmation password matched.

**Code0 contribution:** Identified that the frontend removed the confirmPassword field before sending the registration request.

**Original implementation:**

```javascript
const { confirmPassword, ...details } = form;
const user = await register(details);
```

**Corrected implementation:**

```javascript
const user = await register(form);
```

**Independent verification:** The suggested correction was manually applied, and registration was tested successfully.

**Outcome:** The registration workflow was restored.

### Activity 2: Smart Workload Balancer Review

**File reviewed:** `server/services/workloadService.js`

**Code0 contribution:**

- Reviewed designation-based developer eligibility.
- Verified incomplete task counting.
- Checked exclusion of completed tasks.
- Reviewed minimum-workload selection.
- Identified alphabetical ordering for equal workloads.

**Independent verification:** Multiple developers with the same designation and different incomplete task counts were used to test the recommendation.

**Outcome:** The lower-workload developer was correctly recommended during manual testing. No code modification was required for this activity.

### Activity 3: Deadline Risk Logic Review

**Files and logic reviewed:** Deadline calculation and calendar-date utilities.

**Code0 contribution:**

- Reviewed Overdue, Due Today, Due Soon, and On Track classification.
- Checked completed-task handling.
- Reviewed Asia/Kolkata timezone handling.
- Examined calendar-day difference calculations.

**Independent verification:** Tasks with past, current, and upcoming deadlines were used to verify risk classifications and dashboard counts.

**Outcome:** Overdue, Due Today, Due Soon, and completed-task exclusion were successfully verified through manual testing. On Track logic was reviewed by Code0.

**Observation:** Date storage uses a fixed +05:30 offset, which is suitable for the default India-based configuration but could be generalized for other timezones.

### Activity 4: Email Service Review

**File reviewed:** `server/services/emailService.js`

**Code0 contribution:**

- Reviewed email recipient parameters.
- Examined caller-side task filtering.
- Checked SMTP success and failure handling.
- Reviewed email log persistence.
- Verified the use of deduplication keys.

**Independent verification:** Manual reminders, automatic assignment emails, and scheduled email execution were tested using configured test accounts.

**Outcome:** Actual emails were received, and the email workflow operated successfully during functional testing.

**Observation:** Recipient selection and incomplete-task filtering depend on the calling services. SMTP acceptance does not guarantee inbox delivery.

### Activity 5: Role-Based Authorization Review

**Files reviewed:** Project and task controller authorization logic.

**Code0 contribution:**

- Reviewed manager project ownership restrictions.
- Examined task creation and modification permissions.
- Reviewed developer-specific task visibility.
- Checked assigned-developer status update restrictions.
- Identified potential validation and membership-revalidation improvements.

**Independent verification:** Manager and developer workspaces were tested separately. Developer interfaces did not expose manager-only project editing controls.

**Outcome:** Role-specific UI workflows operated as expected. Controller-level ownership and assignment checks were identified through Code0 review.

**Potential improvements:** Further verify status validation across routes and database schemas, and strengthen project membership revalidation during task-level access.

### Overall Code0 Experience

Code0 was useful for identifying a frontend integration bug, understanding business logic, reviewing authorization, and identifying potential improvements.

Its suggestions were treated as development assistance rather than automatically accepted changes. The registration correction was manually applied, and key application workflows were independently tested.

The remaining four activities were focused source-code reviews without automatic code modification.

## 14. Security and Privacy

DevTask implements the following security practices:

- Password hashing using bcryptjs.
- JWT-based authentication.
- Role-specific authorization.
- Project ownership checks.
- Assigned-task access restrictions.
- Environment-based secret configuration.
- Git ignore rules for private environment files.
- Request validation and error handling.

The repository uses example environment configuration files with placeholder credentials.

Evaluators should configure their own MongoDB database and SMTP account. Access to the original development database or personal test accounts is not required.

Never commit:

- Actual `.env` files.
- MongoDB credentials.
- JWT secrets.
- SMTP passwords.
- API keys.
- Personal test-account information.

## 15. Known Limitations

- The workload recommendation is based on incomplete task count rather than estimated effort, complexity, or developer availability.
- Deadline calculations are primarily designed for the Asia/Kolkata timezone.
- Scheduled jobs require the backend server to remain running.
- Actual email delivery depends on SMTP configuration and email-provider policies.
- SMTP acceptance does not guarantee inbox delivery.
- Some membership-related interface changes may require a page refresh.
- Additional integration testing is needed for deletion workflows, authorization edge cases, and invalid input scenarios.
- Further verification of task-status validation and project membership revalidation is recommended.
- Production-scale load testing has not been performed.

## 16. Future Enhancements

- Effort-based and skill-based workload allocation.
- Developer availability and capacity tracking.
- Configurable multi-timezone deadline calculations.
- Kanban board with drag-and-drop task management.
- Advanced project performance reports.
- Task comments and file attachments.
- Calendar integration.
- Mobile application support.
- Expanded automated integration and security testing.
- Cloud deployment with continuous integration and delivery.


## 17. Project Demonstration

The following document demonstrates the major application workflows,
manager and developer dashboards, smart workload recommendations,
deadline alerts, notifications, and automated email functionality.

[View DevTask Project Demonstration (PDF)](docs/DevTask-finalDemonstration.pdf)

**Privacy Note:** Personal names and identifying information have been
anonymized in the screenshots for privacy purposes.

## 18. Conclusion

DevTask provides a practical solution for managing software development projects through centralized task management, intelligent workload recommendations, deadline monitoring, role-based access, and automated communication.

The project demonstrates full-stack MERN development, REST API integration, database management, authentication, authorization, real-time communication, scheduled background jobs, and AI-assisted debugging and code review.

The application is designed to run without paid AI services and can be configured using independently managed MongoDB and SMTP accounts.
