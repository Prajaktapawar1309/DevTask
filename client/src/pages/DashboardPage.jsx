import { ArrowRight, ArrowUpRight, CircleAlert, ClipboardList, FolderKanban, Users } from "lucide-react";
import {
  Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from "recharts";
import { Link } from "react-router-dom";
import useDashboard from "../hooks/useDashboard.js";
import { useAuth } from "../context/AuthContext.jsx";

const COLORS = ["#a5a3f4", "#6366e8", "#30a46c"];
const RISK_LABEL = { OVERDUE: "Overdue", DUE_TODAY: "Due today", DUE_SOON: "Due soon", ON_TRACK: "On track", COMPLETED: "Completed" };

function StatCard({ label, value, icon: Icon, tone = "purple", to }) {
  const content = <><span className={`dashboard-stat-icon ${tone}`}><Icon size={18} /></span><span className="dashboard-stat-label">{label}</span><strong>{value ?? 0}</strong></>;
  return to ? <Link className="dashboard-stat-card" to={to}>{content}<ArrowUpRight className="stat-arrow" size={15} /></Link> : <article className="dashboard-stat-card">{content}</article>;
}

function TaskList({ tasks, isManager }) {
  if (!tasks.length) return <div className="dashboard-empty">No urgent tasks right now.</div>;
  return tasks.slice(0, 6).map((task) => (
    <div className="dashboard-task-row" key={task.id}>
      <span className={`risk-dot risk-${task.deadlineRisk.toLowerCase()}`} />
      <div className="dashboard-task-main"><strong>{task.title}</strong><small>{task.projectName}{isManager && task.assignee?.name ? ` · ${task.assignee.name}` : ""}</small></div>
      <span className={`risk-label risk-label-${task.deadlineRisk.toLowerCase()}`}>{RISK_LABEL[task.deadlineRisk]}</span>
    </div>
  ));
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { dashboard, loading, error } = useDashboard();
  const isManager = user.role === "manager";

  if (loading) return <main className="dashboard-page"><div className="module-loading"><span className="spinner-border spinner-border-sm" /> Loading your dashboard…</div></main>;
  if (error) return <main className="dashboard-page"><div className="alert alert-danger" role="alert">{error}</div></main>;
  if (!dashboard) return null;

  const stats = dashboard.stats;
  const now = new Intl.DateTimeFormat("en-IN", { dateStyle: "full", timeZone: "Asia/Kolkata" }).format(new Date());
  const managerCards = [
    ["Projects", stats.totalProjects, FolderKanban, "purple", "/manager/projects"],
    ["Developers", stats.totalDevelopers, Users, "blue", "/manager/team"],
    ["Total tasks", stats.totalTasks, ClipboardList, "purple", "/manager/tasks"],
    ["Completed", stats.completedTasks, ClipboardList, "green", "/manager/tasks?status=completed"],
    ["Pending", stats.pendingTasks, ClipboardList, "amber", "/manager/tasks"],
    ["To do", stats.todoTasks, ClipboardList, "slate", "/manager/tasks?status=todo"],
    ["In progress", stats.inProgressTasks, ClipboardList, "blue", "/manager/tasks?status=in_progress"],
    ["Overdue", stats.overdueTasks, CircleAlert, "red", "/manager/deadlines?risk=OVERDUE"],
    ["Due today", stats.dueTodayTasks, CircleAlert, "amber", "/manager/deadlines?risk=DUE_TODAY"],
    ["High priority", stats.highPriorityTasks, CircleAlert, "red", "/manager/tasks?priority=high"],
  ];
  const developerCards = [
    ["Projects", stats.totalProjects, FolderKanban, "purple", "/developer/projects"],
    ["Assigned tasks", stats.totalTasks, ClipboardList, "blue", "/developer/tasks"],
    ["Completed", stats.completedTasks, ClipboardList, "green", "/developer/tasks?status=completed"],
    ["Pending", stats.pendingTasks, ClipboardList, "amber", "/developer/tasks"],
    ["To do", stats.todoTasks, ClipboardList, "slate", "/developer/tasks?status=todo"],
    ["In progress", stats.inProgressTasks, ClipboardList, "blue", "/developer/tasks?status=in_progress"],
    ["Overdue", stats.overdueTasks, CircleAlert, "red", "/developer/deadlines?risk=OVERDUE"],
    ["Due today", stats.dueTodayTasks, CircleAlert, "amber", "/developer/deadlines?risk=DUE_TODAY"],
    ["High priority", stats.highPriorityTasks, CircleAlert, "red", "/developer/tasks?priority=high"],
  ];

  return (
    <main className="dashboard-page">
      <section className="dashboard-welcome">
        <div><p className="module-eyebrow">{now}</p><h1>{isManager ? "Good morning" : "Welcome back"}, {dashboard.name.split(" ")[0]}.</h1><p>{isManager ? "Here’s the team’s delivery picture today. Start with what needs attention." : `${dashboard.designation || "Developer"} · Your projects and priorities, all in one place.`}</p></div>
        <div className="welcome-decoration"><span /><span /><span /></div>
        {isManager && <div className="welcome-actions"><Link to="/manager/projects"><FolderKanban size={15} /> New project</Link><Link to="/manager/tasks"><ClipboardList size={15} /> New task</Link></div>}
      </section>

      <section className="dashboard-stats-grid" aria-label="Workspace statistics">
        {(isManager ? managerCards : developerCards).map(([label, value, icon, tone, to]) => <StatCard key={label} label={label} value={value} icon={icon} tone={tone} to={to} />)}
      </section>

      <section className="dashboard-charts-grid">
        <article className="dashboard-panel">
          <div className="dashboard-panel-heading"><div><p className="module-eyebrow">WORK IN MOTION</p><h2>Task status</h2></div><Link to={isManager ? "/manager/tasks" : "/developer/tasks"}>All tasks <ArrowRight size={14} /></Link></div>
          <div className="chart-area">
            {dashboard.statusDistribution.every((item) => item.value === 0) ? <div className="dashboard-empty">Task status will appear as work is added.</div> : (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart><Pie data={dashboard.statusDistribution} dataKey="value" nameKey="name" innerRadius={58} outerRadius={83} paddingAngle={3} stroke="none">{dashboard.statusDistribution.map((item, index) => <Cell key={item.name} fill={COLORS[index]} />)}</Pie><Tooltip /><text x="50%" y="48%" textAnchor="middle" dominantBaseline="middle" className="chart-total">{stats.totalTasks}</text><text x="50%" y="58%" textAnchor="middle" dominantBaseline="middle" className="chart-caption">tasks</text></PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="chart-legend">{dashboard.statusDistribution.map((item, index) => <span key={item.name}><i style={{ background: COLORS[index] }} />{item.name}<strong>{item.value}</strong></span>)}</div>
        </article>

        <article className="dashboard-panel">
          <div className="dashboard-panel-heading"><div><p className="module-eyebrow">{isManager ? "TEAM CAPACITY" : "YOUR PROJECTS"}</p><h2>{isManager ? "Developer workload" : "Project progress"}</h2></div><Link to={isManager ? "/manager/workload" : "/developer/projects"}>Details <ArrowRight size={14} /></Link></div>
          <div className="chart-area">
            {isManager ? dashboard.developerWorkload.length === 0 ? <div className="dashboard-empty">Workload appears after developers join and receive tasks.</div> : (
              <ResponsiveContainer width="100%" height={250}><BarChart data={dashboard.developerWorkload.slice(0, 8)} layout="vertical" margin={{ left: 12, right: 15 }}><CartesianGrid stroke="#f0f0f5" horizontal={false} /><XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: "#85869a" }} /><YAxis type="category" dataKey="name" width={95} axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: "#67687c" }} /><Tooltip /><Bar dataKey="incompleteTasks" name="Incomplete tasks" fill="#6862df" radius={[0, 6, 6, 0]} barSize={15} /></BarChart></ResponsiveContainer>
            ) : dashboard.projectProgress.length === 0 ? <div className="dashboard-empty">Join a project to see its progress.</div> : (
              <ResponsiveContainer width="100%" height={250}><BarChart data={dashboard.projectProgress.slice(0, 8)} layout="vertical" margin={{ left: 12, right: 15 }}><CartesianGrid stroke="#f0f0f5" horizontal={false} /><XAxis type="number" domain={[0, 100]} unit="%" axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: "#85869a" }} /><YAxis type="category" dataKey="projectName" width={100} axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: "#67687c" }} /><Tooltip formatter={(value) => [`${value}%`, "Complete"]} /><Bar dataKey="progressPercent" name="Complete" fill="#6862df" radius={[0, 6, 6, 0]} barSize={15} /></BarChart></ResponsiveContainer>
            )}
          </div>
        </article>

        <article className="dashboard-panel project-progress-panel">
          <div className="dashboard-panel-heading"><div><p className="module-eyebrow">{isManager ? "PROJECT PORTFOLIO" : "TEAM PROGRESS"}</p><h2>Project completion</h2></div><Link to={isManager ? "/manager/projects" : "/developer/projects"}>Projects <ArrowRight size={14} /></Link></div>
          {dashboard.projectProgress.length === 0 ? <div className="dashboard-empty">Your project progress will appear here.</div> : dashboard.projectProgress.slice(0, 5).map((project) => <div className="progress-project-row" key={project.id}><div><strong>{project.projectName}</strong><span>{project.completedTasks} of {project.totalTasks} tasks complete</span></div><strong>{project.progressPercent}%</strong><div className="progress project-progress"><div className="progress-bar" style={{ width: `${project.progressPercent}%` }} /></div></div>)}
        </article>

        <article className="dashboard-panel urgent-panel">
          <div className="dashboard-panel-heading"><div><p className="module-eyebrow">ATTENTION REQUIRED</p><h2>Urgent deadlines</h2></div><Link to={isManager ? "/manager/deadlines" : "/developer/deadlines"}>All alerts <ArrowRight size={14} /></Link></div>
          <TaskList tasks={dashboard.urgentTasks} isManager={isManager} />
        </article>
      </section>

      <section className="dashboard-lower-grid">
        <article className="dashboard-panel">
          <div className="dashboard-panel-heading"><div><p className="module-eyebrow">LATEST ACTIVITY</p><h2>Recent tasks</h2></div><Link to={isManager ? "/manager/tasks" : "/developer/tasks"}>View tasks <ArrowRight size={14} /></Link></div>
          {dashboard.recentTasks.length === 0 ? <div className="dashboard-empty">Tasks you create or receive will show here.</div> : dashboard.recentTasks.slice(0, 5).map((task) => <div className="recent-task-row" key={task.id}><span className={`status-mini status-${task.status}`} /><div><strong>{task.title}</strong><small>{task.projectName}</small></div><span className={`priority-pill priority-${task.priority}`}>{task.priority}</span></div>)}
        </article>
        <article className="dashboard-panel">
          <div className="dashboard-panel-heading"><div><p className="module-eyebrow">RECENT UPDATES</p><h2>Notifications</h2></div><Link to={isManager ? "/manager/notifications" : "/developer/notifications"}>View all <ArrowRight size={14} /></Link></div>
          {dashboard.recentNotifications.length === 0 ? <div className="dashboard-empty">Relevant team updates will appear here.</div> : dashboard.recentNotifications.slice(0, 5).map((item) => <div className="dashboard-note" key={item._id}><span /><div><strong>{item.message}</strong><small>{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(new Date(item.createdAt))}</small></div></div>)}
        </article>
      </section>
    </main>
  );
}
