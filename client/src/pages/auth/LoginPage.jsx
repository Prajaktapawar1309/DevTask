import { ArrowLeft, ArrowRight, LockKeyhole } from "lucide-react";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { homeForRole } from "../../components/layout/ProtectedRoute.jsx";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const user = await login(form);
      navigate(location.state?.from || homeForRole(user.role), { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to sign in. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-panel">
        <Link to="/" className="back-link"><ArrowLeft size={16} /> Back to DevTask</Link>
        <div className="auth-heading">
          <span className="auth-icon"><LockKeyhole size={20} /></span>
          <p className="auth-eyebrow">WELCOME BACK</p>
          <h1>Good to have you here.</h1>
          <p>Sign in to get back to your team’s work.</p>
        </div>
        {error && <div className="alert alert-danger py-2" role="alert">{error}</div>}
        <form onSubmit={handleSubmit} className="auth-form">
          <label className="form-label" htmlFor="login-email">Work email</label>
          <input id="login-email" className="form-control" type="email" autoComplete="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
          <label className="form-label mt-3" htmlFor="login-password">Password</label>
          <input id="login-password" className="form-control" type="password" autoComplete="current-password" required value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} />
          <button className="btn btn-primary w-100 mt-4" type="submit" disabled={submitting}>
            {submitting ? "Signing in…" : "Sign in"} {!submitting && <ArrowRight size={17} />}
          </button>
        </form>
        <p className="auth-switch">New to DevTask? <Link to="/register">Create an account</Link></p>
      </section>
      <aside className="auth-aside">
        <div className="auth-aside-content">
          <span className="auth-aside-mark">d</span>
          <p className="auth-aside-kicker">YOUR TEAM, IN SYNC</p>
          <h2>Make progress<br />feel visible.</h2>
          <p>Projects and people moving in the same direction. Pick up right where your team left off.</p>
          <div className="auth-aside-line" />
          <span className="auth-aside-caption">DEVTask · TEAM OPERATIONS</span>
        </div>
      </aside>
    </main>
  );
}
