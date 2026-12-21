import { ArrowUpRight, Copy, FolderKanban, Plus, Search, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api.js";
import { useAuth } from "../context/AuthContext.jsx";

function ProjectCard({ project, isManager, onDelete, onUpdate }) {
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(project.projectName);
  const [description, setDescription] = useState(project.description);

  async function copyInvitationCode() {
    try {
      await navigator.clipboard.writeText(project.invitationCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  async function saveEdit(event) {
    event.preventDefault();
    if (await onUpdate(project.id, { projectName: name, description })) setEditing(false);
  }

  return (
    <article className="project-card">
      {editing ? (
        <form className="project-edit-form" onSubmit={saveEdit}>
          <label className="form-label" htmlFor={`project-name-${project.id}`}>Project name</label>
          <input id={`project-name-${project.id}`} className="form-control" value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={100} required />
          <label className="form-label mt-2" htmlFor={`project-description-${project.id}`}>Description</label>
          <textarea id={`project-description-${project.id}`} className="form-control" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={2000} rows="3" />
          <div className="project-card-actions">
            <button type="submit" className="btn btn-primary btn-sm">Save</button>
            <button type="button" className="btn btn-light btn-sm" onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </form>
      ) : (
        <>
          <div className="project-card-heading">
            <span className="project-icon"><FolderKanban size={20} /></span>
            {isManager && <button className="text-action" type="button" onClick={() => setEditing(true)} aria-label={`Edit ${project.projectName}`}>Edit</button>}
          </div>
          <h2>{project.projectName}</h2>
          <p className="project-description">{project.description || "A shared place for your team’s work."}</p>
          <div className="project-progress-heading"><span>Project progress</span><strong>{project.progressPercent}%</strong></div>
          <div className="progress project-progress" role="progressbar" aria-valuenow={project.progressPercent} aria-valuemin="0" aria-valuemax="100">
            <div className="progress-bar" style={{ width: `${project.progressPercent}%` }} />
          </div>
          <div className="project-stats">
            <span><Users size={15} /> {project.totalDevelopers} developers</span>
            <span>{project.completedTasks}/{project.totalTasks} tasks done</span>
          </div>
          <div className="project-invite">
            <div><small>INVITATION CODE</small><strong>{isManager ? project.invitationCode : "Joined project"}</strong></div>
            {isManager && <button type="button" className="copy-code" onClick={copyInvitationCode} aria-label="Copy invitation code"><Copy size={15} /> {copied ? "Copied" : "Copy"}</button>}
          </div>
          <div className="project-card-actions">
            <Link className="btn btn-primary btn-sm" to={`/${isManager ? "manager" : "developer"}/projects/${project.id}`}>View project <ArrowUpRight size={14} /></Link>
            {isManager && <button className="btn btn-outline-danger btn-sm" type="button" onClick={() => onDelete(project)}>Delete</button>}
          </div>
        </>
      )}
    </article>
  );
}

export default function ProjectsPage() {
  const { user } = useAuth();
  const isManager = user.role === "manager";
  const [projects, setProjects] = useState([]);
  const [search, setSearch] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [invitationCode, setInvitationCode] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  async function loadProjects() {
    setLoading(true);
    try {
      const { data } = await api.get("/projects");
      setProjects(data.data.projects);
      setError("");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Projects could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProjects();
    window.addEventListener("devtask:data-refresh", loadProjects);
    return () => window.removeEventListener("devtask:data-refresh", loadProjects);
  }, []);

  const visibleProjects = useMemo(
    () => projects.filter((project) => project.projectName.toLowerCase().includes(search.toLowerCase())),
    [projects, search],
  );

  async function handleCreate(event) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");
    try {
      await api.post("/projects", { projectName: name, description });
      setName("");
      setDescription("");
      setMessage("Project created. Share its invitation code with the team.");
      await loadProjects();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Project could not be created.");
    } finally {
      setSaving(false);
    }
  }

  async function handleJoin(event) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const { data } = await api.post("/projects/join", { invitationCode });
      setInvitationCode("");
      setMessage(`You joined ${data.data.project.projectName}.`);
      await loadProjects();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "The project could not be joined.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(project) {
    if (!window.confirm(`Delete "${project.projectName}" and its tasks? Email audit records will be retained.`)) return;
    try {
      await api.delete(`/projects/${project.id}`);
      setProjects((current) => current.filter((item) => item.id !== project.id));
      setMessage("Project and its active tasks were deleted.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Project could not be deleted.");
    }
  }

  async function handleUpdate(projectId, changes) {
    try {
      await api.put(`/projects/${projectId}`, changes);
      setMessage("Project details updated.");
      await loadProjects();
      return true;
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Project could not be updated.");
      return false;
    }
  }

  return (
    <main className="module-page">
      <header className="module-heading">
        <div>
          <p className="module-eyebrow">{isManager ? "PROJECT PORTFOLIO" : "YOUR WORKSPACES"}</p>
          <h1>{isManager ? "Projects" : "My projects"}</h1>
          <p>{isManager ? "Create focused spaces for the work your team is doing." : "The projects you’re contributing to."}</p>
        </div>
        {isManager && <span className="module-count">{projects.length} projects</span>}
      </header>

      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {message && <div className="alert alert-success" role="status">{message}</div>}

      <div className="project-toolbar">
        <label className="search-control"><Search size={17} /><input aria-label="Search projects" placeholder="Search projects" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        {!isManager && (
          <form className="join-project-form" onSubmit={handleJoin}>
            <input className="form-control" aria-label="Invitation code" placeholder="Enter invitation code" value={invitationCode} onChange={(event) => setInvitationCode(event.target.value)} required />
            <button className="btn btn-primary" type="submit" disabled={saving}>Join project</button>
          </form>
        )}
      </div>

      {isManager && (
        <details className="create-project-panel">
          <summary><Plus size={17} /> Create a project</summary>
          <form onSubmit={handleCreate} className="create-project-form">
            <div className="row g-3">
              <div className="col-md-5"><label className="form-label" htmlFor="project-name">Project name</label><input id="project-name" className="form-control" minLength={2} maxLength={100} value={name} onChange={(event) => setName(event.target.value)} required /></div>
              <div className="col-md-7"><label className="form-label" htmlFor="project-description">Description</label><input id="project-description" className="form-control" maxLength={2000} value={description} onChange={(event) => setDescription(event.target.value)} /></div>
            </div>
            <button className="btn btn-primary mt-3" type="submit" disabled={saving}>{saving ? "Creating…" : "Create project"}</button>
          </form>
        </details>
      )}

      {loading ? <div className="module-loading"><span className="spinner-border spinner-border-sm" /> Loading projects…</div> : visibleProjects.length === 0 ? (
        <div className="module-empty"><span className="empty-icon"><FolderKanban size={22} /></span><h2>{search ? "No matching projects" : isManager ? "Your first project starts here" : "No joined projects yet"}</h2><p>{search ? "Try another project name." : isManager ? "Create a project to invite developers and organize tasks." : "Join a project with an invitation code from your manager."}</p></div>
      ) : (
        <section className="project-grid" aria-label="Projects">
          {visibleProjects.map((project) => <ProjectCard key={project.id} project={project} isManager={isManager} onDelete={handleDelete} onUpdate={handleUpdate} />)}
        </section>
      )}
    </main>
  );
}
