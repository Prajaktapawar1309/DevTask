import { AlertTriangle, Search } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import api from "../services/api.js";
import { useAuth } from "../context/AuthContext.jsx";

const RISKS = ["OVERDUE", "DUE_TODAY", "DUE_SOON", "ON_TRACK", "COMPLETED"];
const RISK_LABEL = { OVERDUE: "Overdue", DUE_TODAY: "Due today", DUE_SOON: "Due soon", ON_TRACK: "On track", COMPLETED: "Completed" };
const STATUS_LABEL = { todo: "To Do", in_progress: "In Progress", completed: "Completed" };

function dueLabel(task) {
  if (task.deadlineRisk === "OVERDUE") {
    const days = Math.abs(task.daysRemaining);
    return `${days} day${days === 1 ? "" : "s"} overdue`;
  }
  if (task.deadlineRisk === "DUE_TODAY") return "Due today";
  if (task.deadlineRisk === "COMPLETED") return "Completed";
  return `${task.daysRemaining} day${task.daysRemaining === 1 ? "" : "s"} left`;
}

export default function DeadlineAlertsPage() {
  const { user } = useAuth();
  const isManager = user.role === "manager";
  const [searchParams] = useSearchParams();
  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [filters, setFilters] = useState({ risk: searchParams.get("risk") || "", projectId: searchParams.get("projectId") || "", q: searchParams.get("q") || "" });
  const filtersRef = useRef(filters);
  const [search, setSearch] = useState(searchParams.get("q") || "");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async (next) => {
    setLoading(true);
    try {
      const params = Object.fromEntries(Object.entries(next).filter(([, value]) => value));
      const { data } = await api.get("/tasks/deadline-alerts", { params });
      setTasks(data.data.tasks);
      setError("");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Deadline alerts could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    api.get("/projects").then(({ data }) => setProjects(data.data.projects)).catch((requestError) => setError(requestError.response?.data?.message || "Projects could not be loaded."));
    load(filters);
    const refresh = () => load(filtersRef.current);
    window.addEventListener("devtask:data-refresh", refresh);
    return () => window.removeEventListener("devtask:data-refresh", refresh);
  }, []);

  function apply(event) {
    event.preventDefault();
    const next = { ...filters, q: search };
    filtersRef.current = next;
    setFilters(next);
    load(next);
  }

  function reset() {
    const next = { risk: "", projectId: "", q: "" };
    filtersRef.current = next;
    setFilters(next);
    setSearch("");
    load(next);
  }

  const counts = RISKS.reduce((result, risk) => ({ ...result, [risk]: tasks.filter((task) => task.deadlineRisk === risk).length }), {});

  return (
    <main className="module-page">
      <header className="module-heading"><div><p className="module-eyebrow">DEADLINE MONITOR</p><h1>Deadline alerts</h1><p>Calendar-date risk is calculated dynamically in Asia/Kolkata.</p></div><span className="module-count">{tasks.length} tasks</span></header>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      <div className="risk-summary-grid">{RISKS.slice(0, 4).map((risk) => <article className={`risk-summary-card risk-card-${risk.toLowerCase()}`} key={risk}><span>{RISK_LABEL[risk]}</span><strong>{counts[risk] || 0}</strong></article>)}</div>
      <form className="task-filters deadline-filters" onSubmit={apply}>
        <label className="search-control"><Search size={16} /><input aria-label="Search deadline alerts" placeholder="Search task or project" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        <select className="form-select" aria-label="Filter by risk" value={filters.risk} onChange={(event) => setFilters({ ...filters, risk: event.target.value })}><option value="">All risk levels</option>{RISKS.map((risk) => <option key={risk} value={risk}>{RISK_LABEL[risk]}</option>)}</select>
        <select className="form-select" aria-label="Filter by project" value={filters.projectId} onChange={(event) => setFilters({ ...filters, projectId: event.target.value })}><option value="">All projects</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.projectName}</option>)}</select>
        <button className="btn btn-primary btn-sm" type="submit">Apply</button><button className="btn btn-light btn-sm" type="button" onClick={reset}>Reset</button>
      </form>
      <section className="content-card task-list-card">
        <div className="content-card-heading"><div><p className="module-eyebrow">RISK-BASED TASKS</p><h2>Deadlines to track</h2></div></div>
        {loading ? <div className="module-loading"><span className="spinner-border spinner-border-sm" /> Checking deadlines…</div> : tasks.length === 0 ? <div className="module-empty compact-empty"><span className="empty-icon"><AlertTriangle size={20} /></span><h2>No matching deadlines</h2><p>Try clearing the filters, or check back as tasks are added.</p></div> : (
          <div className="table-responsive"><table className="table module-table align-middle"><thead><tr><th>Task</th><th>Project</th><th>{isManager ? "Developer" : "Your designation"}</th><th>Priority</th><th>Due date</th><th>Status</th><th>Risk</th></tr></thead><tbody>
            {tasks.map((task) => <tr key={task._id}><td><strong>{task.title}</strong><small>{dueLabel(task)}</small></td><td>{task.projectName}</td><td>{isManager ? <>{task.assignee?.name}<small>{task.assignee?.designation}</small></> : task.assignee?.designation || "—"}</td><td><span className={`priority-pill priority-${task.priority}`}>{task.priority}</span></td><td>{task.dueDate}</td><td><span className={`status-pill status-${task.status}`}>{STATUS_LABEL[task.status]}</span></td><td><span className={`risk-label risk-label-${task.deadlineRisk.toLowerCase()}`}>{RISK_LABEL[task.deadlineRisk]}</span></td></tr>)}
          </tbody></table></div>
        )}
      </section>
    </main>
  );
}
