import { ArrowRight, Scale, Weight } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import api from "../services/api.js";

const DESIGNATIONS = ["Frontend Developer", "Backend Developer", "Full Stack Developer", "UI/UX Designer", "QA Tester", "Database Developer"];

export default function WorkloadPage() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [projectId, setProjectId] = useState("");
  const [designation, setDesignation] = useState("");
  const [workload, setWorkload] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get("/projects").then(({ data }) => {
      setProjects(data.data.projects);
      if (data.data.projects.length) setProjectId(data.data.projects[0].id);
    }).catch((requestError) => setError(requestError.response?.data?.message || "Projects could not be loaded."));
  }, []);

  async function analyze(event) {
    event.preventDefault();
    if (!projectId) return;
    setLoading(true);
    setError("");
    try {
      const params = designation ? { designation } : {};
      const { data } = await api.get(`/tasks/workload/${projectId}`, { params });
      setWorkload(data.data);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Workload could not be calculated.");
    } finally {
      setLoading(false);
    }
  }

  function useRecommendation(developer) {
    navigate(`/manager/tasks?projectId=${projectId}&assignedTo=${developer.id}`);
  }

  return (
    <main className="module-page">
      <header className="module-heading"><div><p className="module-eyebrow">RULE-BASED ALLOCATION</p><h1>Workload management</h1><p>Compare active task counts before deciding who takes the next assignment.</p></div><span className="module-count">Transparent rules</span></header>
      <div className="workload-explainer"><Scale size={19} /><div><strong>How this recommendation works</strong><p>Eligible project members are compared by their incomplete task count (To Do + In Progress). Completed work is excluded. It does not estimate effort, complexity, leave, or skill; you make the final assignment.</p></div></div>
      {error && <div className="alert alert-danger mt-3" role="alert">{error}</div>}
      <form className="workload-controls" onSubmit={analyze}>
        <div><label className="form-label" htmlFor="workload-project">Project</label><select id="workload-project" className="form-select" value={projectId} onChange={(event) => { setProjectId(event.target.value); setWorkload(null); }} required><option value="">Select a project</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.projectName}</option>)}</select></div>
        <div><label className="form-label" htmlFor="workload-designation">Required designation</label><select id="workload-designation" className="form-select" value={designation} onChange={(event) => { setDesignation(event.target.value); setWorkload(null); }}><option value="">Any designation</option>{DESIGNATIONS.map((value) => <option key={value}>{value}</option>)}</select></div>
        <button className="btn btn-primary" type="submit" disabled={!projectId || loading}>{loading ? "Comparing…" : "Compare workload"} <ArrowRight size={15} /></button>
      </form>
      {workload && (
        <div className="workload-results">
          {workload.recommendedDeveloper ? (
            <section className="recommendation-card"><div className="recommendation-icon"><Weight size={20} /></div><div><p className="module-eyebrow">LOWEST CURRENT WORKLOAD</p><h2>{workload.recommendedDeveloper.name}</h2><p>{workload.recommendedDeveloper.designation} · {workload.recommendedDeveloper.incompleteTaskCount} incomplete tasks</p><small>{workload.explanation}</small></div><button className="btn btn-primary" type="button" onClick={() => useRecommendation(workload.recommendedDeveloper)}>Use recommendation <ArrowRight size={15} /></button></section>
          ) : <div className="module-empty"><span className="empty-icon"><Weight size={21} /></span><h2>No eligible developers</h2><p>{workload.explanation} Invite matching developers to this project before assigning a task.</p></div>}
          {workload.eligibleDevelopers.length > 0 && (
            <section className="content-card workload-chart-card">
              <div className="content-card-heading"><div><p className="module-eyebrow">INCOMPLETE TASKS BY DEVELOPER</p><h2>Workload comparison</h2></div></div>
              <ResponsiveContainer width="100%" height={Math.max(230, workload.eligibleDevelopers.length * 52)}>
                <BarChart data={workload.eligibleDevelopers} layout="vertical" margin={{ left: 20, right: 35 }}>
                  <CartesianGrid stroke="#f0f0f5" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "#85869a" }} />
                  <YAxis type="category" dataKey="name" width={125} axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "#67687c" }} />
                  <Tooltip />
                  <Bar dataKey="incompleteTaskCount" name="Incomplete tasks" fill="#6862df" radius={[0, 7, 7, 0]} barSize={20} />
                </BarChart>
              </ResponsiveContainer>
              <div className="workload-choice-list">{workload.eligibleDevelopers.map((developer) => <div key={developer.id}><div><strong>{developer.name}</strong><small>{developer.designation} · {developer.incompleteTaskCount} incomplete</small></div><button className="text-action" type="button" onClick={() => useRecommendation(developer)}>Assign to this developer</button></div>)}</div>
            </section>
          )}
        </div>
      )}
    </main>
  );
}
