import { Search, Users } from "lucide-react";
import { useEffect, useState } from "react";
import api from "../services/api.js";
import { useAuth } from "../context/AuthContext.jsx";

const DESIGNATIONS = ["Frontend Developer", "Backend Developer", "Full Stack Developer", "UI/UX Designer", "QA Tester", "Database Developer"];

export default function TeamManagementPage() {
  const { user } = useAuth();
  const [team, setTeam] = useState({ developers: [], projectCounts: [], designationCounts: [] });
  const [projects, setProjects] = useState([]);
  const [filters, setFilters] = useState({ q: "", projectId: "", designation: "" });
  const [searchText, setSearchText] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function load(nextFilters = filters) {
    setLoading(true);
    try {
      const { data } = await api.get("/team", { params: Object.fromEntries(Object.entries(nextFilters).filter(([, value]) => value)) });
      setTeam(data.data);
      setError("");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Team information could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    api.get("/projects").then(({ data }) => setProjects(data.data.projects)).catch((requestError) => setError(requestError.response?.data?.message || "Projects could not be loaded."));
    load();
  }, []);

  useEffect(() => {
    const refresh = () => load(filters);
    window.addEventListener("devtask:data-refresh", refresh);
    return () => window.removeEventListener("devtask:data-refresh", refresh);
  }, [filters]);

  function applyFilters(event) {
    event.preventDefault();
    const next = { ...filters, q: searchText };
    setFilters(next);
    load(next);
  }

  function clearFilters() {
    const next = { q: "", projectId: "", designation: "" };
    setFilters(next);
    setSearchText("");
    load(next);
  }

  const projectCounts = filters.projectId ? team.projectCounts.filter((item) => item.projectId === filters.projectId) : team.projectCounts;
  const designationCounts = filters.designation
    ? team.designationCounts.filter((item) => item.designation === filters.designation)
    : team.designationCounts;

  return (
    <main className="module-page">
      <header className="module-heading"><div><p className="module-eyebrow">PEOPLE & CAPACITY</p><h1>Team management</h1><p>Understand who is working on what across your projects.</p></div><span className="module-count">{team.developers.length} developers</span></header>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      <div className="team-summary-grid">
        <article className="team-summary-card"><span>PROJECT DISTRIBUTION</span>{projectCounts.length ? projectCounts.map((item) => <div key={item.projectId}><strong>{item.projectName}</strong><b>{item.developerCount}</b></div>) : <small>No projects match these filters.</small>}</article>
        <article className="team-summary-card"><span>DESIGNATION MIX</span>{designationCounts.length ? designationCounts.map((item) => <div key={item.designation}><strong>{item.designation}</strong><b>{item.count}</b></div>) : <small>No matching developers.</small>}</article>
      </div>
      <form className="task-filters" onSubmit={applyFilters}>
        <label className="search-control"><Search size={16} /><input aria-label="Search developers" placeholder="Search developer name" value={searchText} onChange={(event) => setSearchText(event.target.value)} /></label>
        <select className="form-select" aria-label="Filter by project" value={filters.projectId} onChange={(event) => setFilters({ ...filters, projectId: event.target.value })}><option value="">All projects</option>{projects.map((project) => <option value={project.id} key={project.id}>{project.projectName}</option>)}</select>
        <select className="form-select" aria-label="Filter by designation" value={filters.designation} onChange={(event) => setFilters({ ...filters, designation: event.target.value })}><option value="">All designations</option>{DESIGNATIONS.map((value) => <option key={value}>{value}</option>)}</select>
        <button className="btn btn-primary btn-sm" type="submit">Apply</button><button className="btn btn-light btn-sm" type="button" onClick={clearFilters}>Reset</button>
      </form>
      <section className="content-card task-list-card">
        <div className="content-card-heading"><div><p className="module-eyebrow">AUTHORIZED TEAM</p><h2>Developer workload</h2></div></div>
        {loading ? <div className="module-loading"><span className="spinner-border spinner-border-sm" /> Loading team…</div> : team.developers.length === 0 ? <div className="module-empty compact-empty"><span className="empty-icon"><Users size={20} /></span><h2>No team members found</h2><p>Invite developers to your projects using their project invitation codes.</p></div> : (
          <div className="table-responsive"><table className="table module-table align-middle"><thead><tr><th>Developer</th><th>Designation</th><th>Joined projects</th><th>Workload</th><th>Completed</th><th>Incomplete</th><th>Overdue</th><th>Due today</th><th>Last reminder</th></tr></thead><tbody>
            {team.developers.map((developer) => <tr key={developer.id}>
              <td><strong>{developer.name}</strong><small>{developer.email}</small></td>
              <td>{developer.designation}</td>
              <td>{developer.projects.map((project) => project.name).join(", ") || "—"}</td>
              <td><span className={`workload-indicator ${developer.workload >= 5 ? "workload-high" : developer.workload >= 3 ? "workload-medium" : "workload-low"}`}>{developer.workload} tasks</span></td>
              <td>{developer.completedTasks}</td><td>{developer.incompleteTasks}</td><td><span className={developer.overdueTasks ? "text-danger fw-semibold" : ""}>{developer.overdueTasks}</span></td><td>{developer.dueTodayTasks}</td>
              <td>{developer.lastReminderAt ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(new Date(developer.lastReminderAt)) : "—"}</td>
            </tr>)}
          </tbody></table></div>
        )}
      </section>
    </main>
  );
}
