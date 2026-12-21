import { ArrowLeft, Save } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

const DESIGNATIONS = [
  "Frontend Developer",
  "Backend Developer",
  "Full Stack Developer",
  "UI/UX Designer",
  "QA Tester",
  "Database Developer",
];

export default function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const [name, setName] = useState(user.name);
  const [designation, setDesignation] = useState(user.designation || "");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    setError("");
    setSaving(true);
    try {
      await updateProfile(user.role === "developer" ? { name, designation } : { name });
      setMessage("Your profile has been updated.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "We couldn't update your profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="profile-page">
      <Link to={user.role === "manager" ? "/manager/dashboard" : "/developer/dashboard"} className="back-link"><ArrowLeft size={16} /> Back to workspace</Link>
      <section className="profile-card">
        <p className="auth-eyebrow">ACCOUNT SETTINGS</p>
        <h1>Your profile</h1>
        <p className="profile-intro">Keep your team information up to date.</p>
        {message && <div className="alert alert-success py-2" role="status">{message}</div>}
        {error && <div className="alert alert-danger py-2" role="alert">{error}</div>}
        <form onSubmit={handleSubmit} className="auth-form">
          <label className="form-label" htmlFor="profile-name">Full name</label>
          <input id="profile-name" className="form-control" minLength={2} maxLength={80} required value={name} onChange={(event) => setName(event.target.value)} />
          <label className="form-label mt-3" htmlFor="profile-email">Email address</label>
          <input id="profile-email" className="form-control" type="email" value={user.email} disabled />
          <label className="form-label mt-3" htmlFor="profile-role">Application role</label>
          <input id="profile-role" className="form-control" value={user.role === "manager" ? "Project manager" : "Developer"} disabled />
          {user.role === "developer" && (
            <>
              <label className="form-label mt-3" htmlFor="profile-designation">Technical designation</label>
              <select id="profile-designation" className="form-select" required value={designation} onChange={(event) => setDesignation(event.target.value)}>
                {DESIGNATIONS.map((value) => <option key={value}>{value}</option>)}
              </select>
            </>
          )}
          <button className="btn btn-primary mt-4" type="submit" disabled={saving}><Save size={16} /> {saving ? "Saving…" : "Save changes"}</button>
        </form>
      </section>
    </main>
  );
}
