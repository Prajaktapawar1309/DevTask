import { ArrowRight, BellRing, ChartNoAxesColumnIncreasing, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { homeForRole } from "../components/layout/ProtectedRoute.jsx";

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="public-page">
      <nav className="public-nav">
        <Link className="public-brand" to="/"><span className="brand-symbol">d</span> devtask</Link>
        <div className="nav-actions">
          {user ? <Link className="btn btn-primary px-4" to={homeForRole(user.role)}>Open workspace <ArrowRight size={16} /></Link> : (
            <>
              <Link className="nav-login" to="/login">Log in</Link>
              <Link className="btn btn-primary px-4" to="/register">Get started <ArrowRight size={16} /></Link>
            </>
          )}
        </div>
      </nav>
      <main className="public-hero">
        <div className="hero-copy">
          <div className="hero-kicker"><span /> BUILT FOR SOFTWARE TEAMS</div>
          <h1>Good work deserves<br /><span>a clear path forward.</span></h1>
          <p>Bring projects, team workload, and deadlines into one dependable workspace. Less chasing. More making progress.</p>
          <div className="hero-actions">
            <Link className="btn btn-primary btn-lg" to={user ? homeForRole(user.role) : "/register"}>Start your workspace <ArrowRight size={18} /></Link>
            <Link className="hero-secondary" to="/login">Already have an account?</Link>
          </div>
          <div className="hero-proof"><ShieldCheck size={17} /> Clear ownership <span>·</span> Real-time team updates <span>·</span> No guesswork</div>
        </div>
        <div className="hero-visual" aria-label="DevTask team operations overview">
          <div className="visual-orbit orbit-one" />
          <div className="visual-orbit orbit-two" />
          <div className="visual-card">
            <div className="visual-card-header"><span>TEAM PULSE</span><span className="pulse-indicator">LIVE</span></div>
            <h2>Make room for<br />the important work.</h2>
            <div className="visual-metric">
              <span className="metric-icon"><ChartNoAxesColumnIncreasing size={19} /></span>
              <div><strong>Balanced workload</strong><small>See capacity before assigning</small></div>
              <ArrowRight size={17} />
            </div>
            <div className="visual-metric">
              <span className="metric-icon metric-icon-blue"><BellRing size={18} /></span>
              <div><strong>Deadlines in view</strong><small>Know what needs attention</small></div>
              <ArrowRight size={17} />
            </div>
            <div className="visual-card-footer"><span>PROJECT OPERATIONS</span><span>01 — 03</span></div>
          </div>
          <div className="float-chip"><span /> One source of truth</div>
        </div>
      </main>
      <section className="feature-strip" aria-label="DevTask benefits">
        <article><span>01</span><div><strong>Clear ownership</strong><small>Every task has a person and a deadline.</small></div></article>
        <article><span>02</span><div><strong>Fairer assignments</strong><small>Rule-based recommendations show team workload.</small></div></article>
        <article><span>03</span><div><strong>Fewer surprises</strong><small>Timely alerts and updates keep work moving.</small></div></article>
      </section>
    </div>
  );
}
