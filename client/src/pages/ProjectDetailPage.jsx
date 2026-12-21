import { ArrowLeft, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../services/api.js";
import { useAuth } from "../context/AuthContext.jsx";

const STATUS_LABELS = { todo: "To Do", in_progress: "In Progress", completed: "Completed" };

export default function ProjectDetailPage() {
  const { projectId } = useParams();
  const { user } = useAuth();
  const isManager = user.role === "manager";
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const load = () => api.get(`/projects/${projectId}`)
      .then(({ data }) => { if (active) setResult(data.data); })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || "Project details could not be loaded."); });
    load();
    window.addEventListener("devtask:data-refresh", load);
    return () => {
      active = false;
      window.removeEventListener("devtask:data-refresh", load);
    };
  }, [projectId]);

  if (error) return <main className="module-page"><div className="alert alert-danger" role="alert">{error}</div><Link to={isManager ? "/manager/projects" : "/developer/projects"}>Back to projects</Link></main>;
  if (!result) return <main className="module-page"><div className="module-loading"><span className="spinner-border spinner-border-sm" /> Loading project…</div></main>;

  const { project, tasks } = result;
  const designations = project.members.reduce((counts, member) => {
    const designation = member.designation || "Unspecified";
    counts[designation] = (counts[designation] || 0) + 1;
    return counts;
  }, {});

  return (
    <main className="module-page">
      <Link className="back-link" to={isManager ? "/manager/projects" : "/developer/projects"}><ArrowLeft size={16} /> Back to projects</Link>
      <header className="module-heading project-detail-heading">
        <div><p className="module-eyebrow">PROJECT OVERVIEW</p><h1>{project.projectName}</h1><p>{project.description}</p></div>
        <div className="detail-progress"><strong>{project.progressPercent}%</strong><span>complete</span></div>
      </header>
      <div className="project-detail-stats"><span>{project.totalTasks} total tasks</span><span>{project.completedTasks} completed</span><span>{project.pendingTasks} pending</span><span><Users size={15} /> {project.totalDevelopers} developers</span></div>
      <div className="project-detail-grid">
        <section className="content-card">
          <div className="content-card-heading"><div><p className="module-eyebrow">DELIVERY</p><h2>Project tasks</h2></div><Link className="text-action" to={isManager ? "/manager/tasks" : "/developer/tasks"}>Open task list</Link></div>
          {tasks.length === 0 ? <p className="subtle-empty">No tasks have been added to this project yet.</p> : (
            <div className="table-responsive"><table className="table module-table align-middle"><thead><tr><th>Task</th><th>Assignee</th><th>Status</th><th>Due date</th></tr></thead><tbody>
              {tasks.map((task) => <tr key={task._id}><td><strong>{task.title}</strong><small>{task.priority} priority</small></td><td>{task.assignedTo?.name || "Unassigned"}</td><td><span className={`status-pill status-${task.status}`}>{STATUS_LABELS[task.status]}</span></td><td>{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(new Date(task.dueDate))}</td></tr>)}
            </tbody></table></div>
          )}
        </section>
        <section className="content-card">
          <div className="content-card-heading"><div><p className="module-eyebrow">PEOPLE</p><h2>Team members</h2></div><span className="small-count">{project.members.length} members</span></div>
          {project.members.length === 0 ? <p className="subtle-empty">Invite developers with the project code.</p> : project.members.map((member) => (
            <div className="member-row" key={member._id}><span className="member-avatar">{member.name.slice(0, 1).toUpperCase()}</span><div><strong>{member.name}</strong><small>{member.designation}</small></div>{isManager && <span className="member-email">{member.email}</span>}</div>
          ))}
          <div className="designation-summary"><p className="module-eyebrow">TEAM COMPOSITION</p>{Object.entries(designations).length === 0 ? <span className="subtle-empty">No developers joined yet.</span> : Object.entries(designations).map(([label, count]) => <div key={label}><span>{label}</span><strong>{count}</strong></div>)}</div>
        </section>
      </div>
    </main>
  );
}
