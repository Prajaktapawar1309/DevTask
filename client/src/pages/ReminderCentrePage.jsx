import { Eye, Mail, Send } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import api from "../services/api.js";

function dateTime(value) {
  return value ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(value)) : "—";
}

export default function ReminderCentrePage() {
  const [team, setTeam] = useState([]);
  const [logs, setLogs] = useState([]);
  const [developerId, setDeveloperId] = useState("");
  const [preview, setPreview] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [teamResponse, logResponse] = await Promise.all([api.get("/team"), api.get("/reminders/logs")]);
      setTeam(teamResponse.data.data.developers);
      setLogs(logResponse.data.data.logs);
      setError("");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Reminder centre data could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function createPreview(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    setPreview(null);
    try {
      const { data } = await api.post("/reminders/preview", { developerId });
      setPreview(data.data);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Email preview could not be generated.");
    }
  }

  async function sendReminder() {
    if (!preview?.willSend) return;
    if (!window.confirm(`Send a reminder to ${preview.recipient.name}? The recipient address is taken from their account.`)) return;
    setSending(true);
    setError("");
    setMessage("");
    try {
      const { data } = await api.post("/reminders/send", { developerId });
      setMessage(data.message);
      setPreview(null);
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "The email was not accepted by SMTP.");
      await load();
    } finally {
      setSending(false);
    }
  }

  const selectedDeveloper = team.find((developer) => developer.id === developerId);

  return (
    <main className="module-page">
      <header className="module-heading"><div><p className="module-eyebrow">MANAGER COMMUNICATIONS</p><h1>Email reminder centre</h1><p>Preview project-scoped task summaries before sending a reminder.</p></div><span className="module-count">{team.length} developers</span></header>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {message && <div className="alert alert-info" role="status">{message}</div>}
      <section className="content-card reminder-select-card">
        <div className="content-card-heading"><div><p className="module-eyebrow">SELECT A RECIPIENT</p><h2>Developer task summary</h2></div><Mail size={18} color="#6261b9" /></div>
        <form className="reminder-recipient-form" onSubmit={createPreview}>
          <div><label className="form-label" htmlFor="reminder-developer">Developer</label><select id="reminder-developer" className="form-select" value={developerId} onChange={(event) => { setDeveloperId(event.target.value); setPreview(null); }} required><option value="">Select a developer</option>{team.map((developer) => <option value={developer.id} key={developer.id}>{developer.name} · {developer.designation}</option>)}</select></div>
          <button className="btn btn-primary" type="submit" disabled={!developerId || loading}><Eye size={15} /> Preview email</button>
        </form>
        {selectedDeveloper && <div className="reminder-metrics"><span><strong>{selectedDeveloper.incompleteTasks}</strong> pending</span><span><strong>{selectedDeveloper.highPriorityTasks}</strong> high priority</span><span><strong>{selectedDeveloper.overdueTasks}</strong> overdue</span><span><strong>{selectedDeveloper.dueTodayTasks}</strong> due today</span><span>Last reminder: <strong>{dateTime(selectedDeveloper.lastReminderAt)}</strong></span></div>}
      </section>
      {preview && <section className="content-card email-preview-card">
        <div className="content-card-heading"><div><p className="module-eyebrow">NO EMAIL HAS BEEN SENT</p><h2>Preview · {preview.subject}</h2></div><span className="small-count">To: {preview.recipient.email}</span></div>
        {preview.willSend ? <iframe className="email-preview-frame" title="Personalized reminder email preview" sandbox="" srcDoc={preview.html} /> : <div className="module-empty compact-empty"><h2>No incomplete tasks</h2><p>This developer has no incomplete tasks in your projects, so no reminder can be sent.</p></div>}
        <button className="btn btn-primary mt-3" type="button" onClick={sendReminder} disabled={!preview.willSend || sending}><Send size={15} /> {sending ? "Sending…" : "Confirm and send"}</button>
      </section>}
      <section className="content-card email-history-card">
        <div className="content-card-heading"><div><p className="module-eyebrow">AUDIT HISTORY</p><h2>Authorized email history</h2></div></div>
        {loading ? <div className="module-loading"><span className="spinner-border spinner-border-sm" /> Loading email history…</div> : logs.length === 0 ? <p className="subtle-empty">No authorized reminder or report emails have been recorded.</p> : <div className="table-responsive"><table className="table module-table align-middle"><thead><tr><th>Type</th><th>Recipient</th><th>Subject</th><th>Status</th><th>Recorded</th></tr></thead><tbody>{logs.map((log) => <tr key={log._id}><td>{log.emailType.replaceAll("_", " ")}</td><td>{log.recipientEmail}</td><td><strong>{log.subject}</strong></td><td><span className={`email-status email-${log.status}`}>{log.status.replaceAll("_", " ")}</span>{log.error && <small>{log.error}</small>}</td><td>{dateTime(log.sentAt || log.createdAt)}</td></tr>)}</tbody></table></div>}
      </section>
    </main>
  );
}
