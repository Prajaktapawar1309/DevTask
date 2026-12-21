import { ArrowLeft, ArrowRight, UserRoundPlus } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { homeForRole } from "../../components/layout/ProtectedRoute.jsx";

const DESIGNATIONS = [
  "Frontend Developer",
  "Backend Developer",
  "Full Stack Developer",
  "UI/UX Designer",
  "QA Tester",
  "Database Developer",
];

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "", email: "", password: "", confirmPassword: "", role: "developer", designation: "",
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    if (form.password !== form.confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      const user = await register(form);
      navigate(homeForRole(user.role), { replace: true });
    } catch (requestError) {
      const validationMessage = requestError.response?.data?.errors?.[0]?.message;
      setError(validationMessage || requestError.response?.data?.message || "Unable to create your account. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-panel auth-panel-register">
        <Link to="/" className="back-link"><ArrowLeft size={16} /> Back to DevTask</Link>
        <div className="auth-heading">
          <span className="auth-icon"><UserRoundPlus size={20} /></span>
          <p className="auth-eyebrow">YOUR TEAM WORKSPACE</p>
          <h1>Let’s get you set up.</h1>
          <p>Create an account to start organizing great work.</p>
        </div>
        {error && <div className="alert alert-danger py-2" role="alert">{error}</div>}
        <form onSubmit={handleSubmit} className="auth-form">
          <label className="form-label" htmlFor="register-name">Full name</label>
          <input id="register-name" className="form-control" autoComplete="name" minLength={2} maxLength={80} required value={form.name} onChange={(event) => update("name", event.target.value)} />
          <label className="form-label mt-3" htmlFor="register-email">Work email</label>
          <input id="register-email" className="form-control" type="email" autoComplete="email" required value={form.email} onChange={(event) => update("email", event.target.value)} />
          <div className="row g-3 mt-0">
            <div className="col-sm-6">
              <label className="form-label mt-3" htmlFor="register-role">I’m joining as</label>
              <select id="register-role" className="form-select" value={form.role} onChange={(event) => { update("role", event.target.value); update("designation", ""); }}>
                <option value="developer">Developer</option>
                <option value="manager">Project manager</option>
              </select>
            </div>
            {form.role === "developer" && (
              <div className="col-sm-6">
                <label className="form-label mt-3" htmlFor="register-designation">Designation</label>
                <select id="register-designation" className="form-select" required value={form.designation} onChange={(event) => update("designation", event.target.value)}>
                  <option value="" disabled>Select role</option>
                  {DESIGNATIONS.map((designation) => <option key={designation}>{designation}</option>)}
                </select>
              </div>
            )}
          </div>
          <label className="form-label mt-3" htmlFor="register-password">Password</label>
          <input id="register-password" className="form-control" type="password" autoComplete="new-password" minLength={8} required value={form.password} onChange={(event) => update("password", event.target.value)} aria-describedby="password-hint" />
          <small id="password-hint" className="form-text">8+ characters with uppercase, lowercase, number, and symbol.</small>
          <label className="form-label mt-3" htmlFor="register-confirm">Confirm password</label>
          <input id="register-confirm" className="form-control" type="password" autoComplete="new-password" required value={form.confirmPassword} onChange={(event) => update("confirmPassword", event.target.value)} />
          <button className="btn btn-primary w-100 mt-4" type="submit" disabled={submitting}>
            {submitting ? "Creating account…" : "Create account"} {!submitting && <ArrowRight size={17} />}
          </button>
        </form>
        <p className="auth-switch">Already part of DevTask? <Link to="/login">Sign in</Link></p>
      </section>
      <aside className="auth-aside">
        <div className="auth-aside-content">
          <span className="auth-aside-mark">d</span>
          <p className="auth-aside-kicker">CLEARER WORK. BETTER FLOW.</p>
          <h2>Build with<br />your team.</h2>
          <p>Give every project a shared home, every task a clear owner, and every teammate a fair view of the work.</p>
          <div className="auth-aside-line" />
          <span className="auth-aside-caption">DEVTask · TEAM OPERATIONS</span>
        </div>
      </aside>
    </main>
  );
}
