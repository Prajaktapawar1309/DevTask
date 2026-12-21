import { ArrowDownUp, ClipboardList, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import api from "../services/api.js";
import { useAuth } from "../context/AuthContext.jsx";

const STATUSES = ["todo", "in_progress", "completed"];
const STATUS_LABELS = { todo: "To Do", in_progress: "In Progress", completed: "Completed" };
const PRIORITIES = ["low", "medium", "high"];
const DESIGNATIONS = ["Frontend Developer", "Backend Developer", "Full Stack Developer", "UI/UX Designer", "QA Tester", "Database Developer"];

const blankTask = {
  title: "", description: "", projectId: "", assignedTo: "", requiredDesignation: "",
  priority: "medium", status: "todo", dueDate: "",
};

export default function TasksPage() {
  const { user } = useAuth();
  const isManager = user.role === "manager";
  const [searchParams] = useSearchParams();
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [filters, setFilters] = useState({
    q: searchParams.get("q") || "",
    projectId: searchParams.get("projectId") || "",
    assignedTo: searchParams.get("assignedTo") || "",
    designation: "",
    deadlineRisk: "",
    status: searchParams.get("status") || "",
    priority: searchParams.get("priority") || "",
    sort: "dueDate",
    order: "asc",
  });
  const [form, setForm] = useState({
    ...blankTask,
    projectId: searchParams.get("projectId") || "",
    assignedTo: searchParams.get("assignedTo") || "",
  });
  const [editingId, setEditingId] = useState(null);
  const [searchInput, setSearchInput] = useState(searchParams.get("q") || "");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  async function loadProjects() {
    const { data } = await api.get("/projects");
    setProjects(data.data.projects);
  }

  async function loadTasks(nextFilters = filters) {
    setLoading(true);
    try {
      const params = Object.fromEntries(Object.entries(nextFilters).filter(([, value]) => value !== ""));
      const { data } = await api.get("/tasks", { params });
      setTasks(data.data.tasks);
      setError("");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Tasks could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    Promise.all([loadProjects(), loadTasks()]).catch((requestError) => {
      setError(requestError.response?.data?.message || "Workspace data could not be loaded.");
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    const refresh = () => loadTasks(filters);
    window.addEventListener("devtask:data-refresh", refresh);
    return () => window.removeEventListener("devtask:data-refresh", refresh);
  }, [filters]);

  const selectedProject = useMemo(() => projects.find((project) => project.id === form.projectId), [projects, form.projectId]);
  const eligibleMembers = useMemo(() => {
    const members = selectedProject?.members || [];
    return form.requiredDesignation ? members.filter((member) => member.designation === form.requiredDesignation) : members;
  }, [selectedProject, form.requiredDesignation]);

  function changeField(field, value) {
    setForm((current) => {
      const next = { ...current, [field]: value };
      if (field === "projectId" || field === "requiredDesignation") {
        const project = projects.find((item) => item.id === next.projectId);
        const candidates = project?.members || [];
        const eligible = next.requiredDesignation
          ? candidates.filter((member) => member.designation === next.requiredDesignation)
          : candidates;
        if (!eligible.some((member) => member._id === next.assignedTo)) next.assignedTo = "";
      }
      return next;
    });
  }

  function applyFilters(event) {
    event.preventDefault();
    const next = { ...filters, q: searchInput };
    setFilters(next);
    loadTasks(next);
  }

  function clearFilters() {
    const next = { q: "", projectId: "", assignedTo: "", designation: "", deadlineRisk: "", status: "", priority: "", sort: "dueDate", order: "asc" };
    setFilters(next);
    setSearchInput("");
    loadTasks(next);
  }

  function startEdit(task) {
    setEditingId(task.id);
    setForm({
      title: task.title,
      description: task.description,
      projectId: task.projectId,
      assignedTo: task.assignedTo,
      requiredDesignation: task.requiredDesignation || "",
      priority: task.priority,
      status: task.status,
      dueDate: task.dueDate,
    });
    setMessage("");
    setError("");
  }

  function resetForm() {
    setEditingId(null);
    setForm(blankTask);
  }

  async function saveTask(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    const payload = { ...form, requiredDesignation: form.requiredDesignation || null };
    try {
      let response;
      if (editingId) {
        response = await api.put(`/tasks/${editingId}`, payload);
      } else {
        response = await api.post("/tasks", payload);
      }
      const emailDelivery = response.data.data.emailDelivery;
      const isReassignment = editingId && emailDelivery;
      setMessage(emailDelivery?.status === "failed"
        ? `Task was saved, but the ${isReassignment ? "reassignment" : "assignment"} email failed: ${emailDelivery.error || "SMTP is unavailable."}`
        : editingId ? "Task updated." : "Task created and assigned. SMTP acceptance does not guarantee inbox delivery.");
      resetForm();
      await loadTasks();
    } catch (requestError) {
      setError(requestError.response?.data?.errors?.[0]?.message || requestError.response?.data?.message || "Task could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteTask(task) {
    if (!window.confirm(`Delete "${task.title}"?`)) return;
    try {
      await api.delete(`/tasks/${task.id}`);
      setMessage("Task deleted.");
      setTasks((current) => current.filter((item) => item.id !== task.id));
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Task could not be deleted.");
    }
  }

  async function changeStatus(taskId, status) {
    try {
      await api.patch(`/tasks/${taskId}/status`, { status });
      setMessage("Task status updated.");
      await loadTasks();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Task status could not be updated.");
    }
  }

  function toggleSort() {
    const next = { ...filters, order: filters.order === "asc" ? "desc" : "asc" };
    setFilters(next);
    loadTasks(next);
  }

  return (
    <main className="module-page">
      <header className="module-heading">
        <div><p className="module-eyebrow">{isManager ? "DELIVERY TRACKER" : "YOUR ASSIGNMENTS"}</p><h1>{isManager ? "Tasks" : "My tasks"}</h1><p>{isManager ? "Keep ownership, priority, and timing clear." : "Your work, priorities, and due dates in one place."}</p></div>
        <span className="module-count">{tasks.length} tasks</span>
      </header>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {message && <div className="alert alert-success" role="status">{message}</div>}

      {isManager && (
        <details className="create-project-panel task-form-panel" open={Boolean(editingId || searchParams.get("assignedTo"))}>
          <summary><Plus size={17} /> {editingId ? "Edit task" : "Create a task"}</summary>
          <form onSubmit={saveTask} className="task-form">
            <div className="row g-3">
              <div className="col-md-6"><label className="form-label" htmlFor="task-title">Task title</label><input id="task-title" className="form-control" minLength={2} maxLength={160} value={form.title} onChange={(event) => changeField("title", event.target.value)} required /></div>
              <div className="col-md-6"><label className="form-label" htmlFor="task-project">Project</label><select id="task-project" className="form-select" value={form.projectId} onChange={(event) => changeField("projectId", event.target.value)} required><option value="">Select a project</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.projectName}</option>)}</select></div>
              <div className="col-12"><label className="form-label" htmlFor="task-description">Description</label><textarea id="task-description" className="form-control" rows="2" maxLength={5000} value={form.description} onChange={(event) => changeField("description", event.target.value)} /></div>
              <div className="col-md-6"><label className="form-label" htmlFor="task-designation">Required designation <span className="optional-label">Optional</span></label><select id="task-designation" className="form-select" value={form.requiredDesignation} onChange={(event) => changeField("requiredDesignation", event.target.value)}><option value="">Any designation</option>{DESIGNATIONS.map((designation) => <option key={designation}>{designation}</option>)}</select></div>
              <div className="col-md-6"><label className="form-label" htmlFor="task-assignee">Assign developer</label><select id="task-assignee" className="form-select" value={form.assignedTo} onChange={(event) => changeField("assignedTo", event.target.value)} required disabled={!form.projectId}><option value="">Select an eligible developer</option>{eligibleMembers.map((member) => <option key={member._id} value={member._id}>{member.name} · {member.designation}</option>)}</select>{form.projectId && eligibleMembers.length === 0 && <small className="text-danger">No eligible project members. Invite a developer first.</small>}</div>
              <div className="col-sm-4"><label className="form-label" htmlFor="task-priority">Priority</label><select id="task-priority" className="form-select" value={form.priority} onChange={(event) => changeField("priority", event.target.value)}>{PRIORITIES.map((priority) => <option key={priority} value={priority}>{priority[0].toUpperCase() + priority.slice(1)}</option>)}</select></div>
              {editingId && <div className="col-sm-4"><label className="form-label" htmlFor="task-status">Status</label><select id="task-status" className="form-select" value={form.status} onChange={(event) => changeField("status", event.target.value)}>{STATUSES.map((status) => <option key={status} value={status}>{STATUS_LABELS[status]}</option>)}</select></div>}
              <div className="col-sm-4"><label className="form-label" htmlFor="task-due">Due date</label><input id="task-due" className="form-control" type="date" value={form.dueDate} onChange={(event) => changeField("dueDate", event.target.value)} required /></div>
            </div>
            <div className="d-flex gap-2 mt-3"><button className="btn btn-primary" type="submit" disabled={saving || eligibleMembers.length === 0}>{saving ? "Saving…" : editingId ? "Save task" : "Create task"}</button>{editingId && <button className="btn btn-light" type="button" onClick={resetForm}>Cancel edit</button>}</div>
          </form>
        </details>
      )}

      <form className="task-filters" onSubmit={applyFilters}>
        <label className="search-control"><Search size={16} /><input aria-label="Search tasks" placeholder={isManager ? "Search tasks, projects, developers" : "Search tasks or projects"} value={searchInput} onChange={(event) => setSearchInput(event.target.value)} /></label>
        <select className="form-select" aria-label="Filter by project" value={filters.projectId} onChange={(event) => setFilters({ ...filters, projectId: event.target.value })}><option value="">All projects</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.projectName}</option>)}</select>
        {isManager && <select className="form-select" aria-label="Filter by developer" value={filters.assignedTo} onChange={(event) => setFilters({ ...filters, assignedTo: event.target.value })}><option value="">All developers</option>{[...new Map(projects.flatMap((project) => project.members || []).map((member) => [member._id, member])).values()].map((member) => <option key={member._id} value={member._id}>{member.name}</option>)}</select>}
        {isManager && <select className="form-select" aria-label="Filter by designation" value={filters.designation} onChange={(event) => setFilters({ ...filters, designation: event.target.value })}><option value="">All designations</option>{DESIGNATIONS.map((value) => <option key={value}>{value}</option>)}</select>}
        <select className="form-select" aria-label="Filter by status" value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })}><option value="">All statuses</option>{STATUSES.map((status) => <option key={status} value={status}>{STATUS_LABELS[status]}</option>)}</select>
        <select className="form-select" aria-label="Filter by priority" value={filters.priority} onChange={(event) => setFilters({ ...filters, priority: event.target.value })}><option value="">All priorities</option>{PRIORITIES.map((priority) => <option key={priority} value={priority}>{priority[0].toUpperCase() + priority.slice(1)}</option>)}</select>
        <select className="form-select" aria-label="Filter by deadline risk" value={filters.deadlineRisk} onChange={(event) => setFilters({ ...filters, deadlineRisk: event.target.value })}><option value="">All deadlines</option>{["OVERDUE", "DUE_TODAY", "DUE_SOON", "ON_TRACK", "COMPLETED"].map((risk) => <option key={risk} value={risk}>{risk.replaceAll("_", " ")}</option>)}</select>
        <select className="form-select" aria-label="Sort tasks by" value={filters.sort} onChange={(event) => setFilters({ ...filters, sort: event.target.value })}><option value="dueDate">Due date</option><option value="priority">Priority</option><option value="createdAt">Created date</option></select>
        <button className="btn btn-primary btn-sm" type="submit">Apply</button>
        <button className="btn btn-light btn-sm" type="button" onClick={clearFilters}>Reset</button>
      </form>

      <section className="content-card task-list-card">
        <div className="content-card-heading"><div><p className="module-eyebrow">TASK REGISTER</p><h2>{isManager ? "Project tasks" : "Assigned to me"}</h2></div><button className="sort-button" type="button" onClick={toggleSort}><ArrowDownUp size={15} /> {filters.sort} {filters.order === "asc" ? "↑" : "↓"}</button></div>
        {loading ? <div className="module-loading"><span className="spinner-border spinner-border-sm" /> Loading tasks…</div> : tasks.length === 0 ? (
          <div className="module-empty compact-empty"><span className="empty-icon"><ClipboardList size={21} /></span><h2>No matching tasks</h2><p>{filters.q || filters.projectId || filters.status || filters.priority ? "Adjust or reset your filters." : isManager ? "Create a task and assign it to a project member." : "When a manager assigns work to you, it will appear here."}</p></div>
        ) : (
          <div className="table-responsive"><table className="table module-table align-middle"><thead><tr><th>Task</th><th>Project</th><th>{isManager ? "Developer" : "Your designation"}</th><th>Due date</th><th>Status</th><th>Priority</th><th>Actions</th></tr></thead><tbody>
            {tasks.map((task) => <tr key={task.id}>
              <td><strong>{task.title}</strong><small>{task.description}</small></td>
              <td>{task.projectName}</td>
              <td>{isManager ? <>{task.assignee?.name}<small>{task.assignee?.designation}</small></> : task.assignee?.designation || "—"}</td>
              <td>{task.dueDate}</td>
              <td>{isManager ? <span className={`status-pill status-${task.status}`}>{STATUS_LABELS[task.status]}</span> : <select className="status-select" aria-label={`Update status for ${task.title}`} value={task.status} onChange={(event) => changeStatus(task.id, event.target.value)}>{STATUSES.map((status) => <option key={status} value={status}>{STATUS_LABELS[status]}</option>)}</select>}</td>
              <td><span className={`priority-pill priority-${task.priority}`}>{task.priority}</span></td>
              <td><div className="table-actions">{isManager && <button className="table-icon" type="button" onClick={() => startEdit(task)} aria-label={`Edit ${task.title}`}><Pencil size={15} /></button>}{isManager && <button className="table-icon danger" type="button" onClick={() => deleteTask(task)} aria-label={`Delete ${task.title}`}><Trash2 size={15} /></button>}</div></td>
            </tr>)}
          </tbody></table></div>
        )}
      </section>
    </main>
  );
}
