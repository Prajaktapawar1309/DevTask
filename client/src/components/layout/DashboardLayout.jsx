import {
  Activity, Bell, BriefcaseBusiness, CalendarClock, ChartNoAxesColumnIncreasing,
  ClipboardList, LogOut, Mail, Users, UserRound, Weight,
} from "lucide-react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import NotificationBell from "../notifications/NotificationBell.jsx";
import { useSocket } from "../../context/SocketContext.jsx";

const managerLinks = [
  { to: "/manager/dashboard", label: "Dashboard", icon: ChartNoAxesColumnIncreasing },
  { to: "/manager/projects", label: "Projects", icon: BriefcaseBusiness },
  { to: "/manager/tasks", label: "Tasks", icon: ClipboardList },
  { to: "/manager/team", label: "Team management", icon: Users },
  { to: "/manager/workload", label: "Workload", icon: Weight },
  { to: "/manager/deadlines", label: "Deadline alerts", icon: CalendarClock },
  { to: "/manager/emails", label: "Email reminders", icon: Mail },
  { to: "/manager/notifications", label: "Notifications", icon: Bell },
];

const developerLinks = [
  { to: "/developer/dashboard", label: "Dashboard", icon: ChartNoAxesColumnIncreasing },
  { to: "/developer/projects", label: "My projects", icon: BriefcaseBusiness },
  { to: "/developer/tasks", label: "My tasks", icon: ClipboardList },
  { to: "/developer/deadlines", label: "Deadline alerts", icon: CalendarClock },
  { to: "/developer/notifications", label: "Notifications", icon: Bell },
];

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const { connected } = useSocket();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const links = user.role === "manager" ? managerLinks : developerLinks;

  async function handleLogout() {
    try {
      await logout();
    } finally {
      navigate("/", { replace: true });
    }
  }

  return (
    <div className="app-shell">
      <aside className={`app-sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <NavLink className="sidebar-brand" to="/"><span className="sidebar-brand-mark">d</span><span>devtask</span></NavLink>
        <p className="sidebar-label">WORKSPACE</p>
        <nav className="sidebar-nav" aria-label="Main navigation">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} onClick={() => setMenuOpen(false)} className={({ isActive }) => `sidebar-link ${isActive ? "selected" : ""}`}>
              <Icon size={17} strokeWidth={1.8} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <NavLink to={`/${user.role}/profile`} onClick={() => setMenuOpen(false)} className={({ isActive }) => `sidebar-link ${isActive ? "selected" : ""}`}>
            <UserRound size={17} /><span>Profile</span>
          </NavLink>
          <button className="sidebar-link sidebar-logout" type="button" onClick={handleLogout}><LogOut size={17} /><span>Log out</span></button>
          <div className="sidebar-user">
            <span className="sidebar-avatar">{user.name.slice(0, 1).toUpperCase()}</span>
            <div><strong>{user.name}</strong><small>{user.designation || "Project manager"}</small></div>
            <span className={`connection-indicator ${connected ? "connected" : ""}`} title={connected ? "Live updates connected" : "Live updates reconnecting"} />
          </div>
        </div>
      </aside>
      {menuOpen && <button className="sidebar-scrim" type="button" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
      <div className="app-main">
        <header className="app-topbar">
          <button className="mobile-menu-button" type="button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle navigation"><Activity size={18} /></button>
          <div className="topbar-context"><span>{user.role === "manager" ? "MANAGER WORKSPACE" : "DEVELOPER WORKSPACE"}</span><small>{new Intl.DateTimeFormat("en-IN", { dateStyle: "full", timeZone: "Asia/Kolkata" }).format(new Date())}</small></div>
          <div className="topbar-actions"><NotificationBell /><NavLink className="topbar-profile" to={`/${user.role}/profile`} aria-label="Profile"><span>{user.name.slice(0, 1).toUpperCase()}</span></NavLink></div>
        </header>
        <div className="app-content"><Outlet /></div>
      </div>
    </div>
  );
}
