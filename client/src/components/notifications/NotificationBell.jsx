import { Bell } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../services/api.js";
import { useAuth } from "../../context/AuthContext.jsx";

function timeAgo(value) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export default function NotificationBell() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loadError, setLoadError] = useState("");

  const loadNotifications = useCallback(async () => {
    try {
      const { data } = await api.get("/notifications", { params: { limit: 6 } });
      setNotifications(data.data.notifications);
      setUnreadCount(data.data.unreadCount);
      setLoadError("");
    } catch (error) {
      setLoadError(error.response?.data?.message || "Notifications are temporarily unavailable.");
    }
  }, []);

  useEffect(() => {
    loadNotifications();
    const refresh = () => loadNotifications();
    window.addEventListener("devtask:notification", refresh);
    window.addEventListener("devtask:data-refresh", refresh);
    return () => {
      window.removeEventListener("devtask:notification", refresh);
      window.removeEventListener("devtask:data-refresh", refresh);
    };
  }, [loadNotifications, user]);

  return (
    <details className="notification-menu">
      <summary aria-label={`Notifications, ${unreadCount} unread`}>
        <Bell size={18} />
        {unreadCount > 0 && <span className="notification-count">{unreadCount > 99 ? "99+" : unreadCount}</span>}
      </summary>
      <div className="notification-popover">
        <div className="notification-popover-heading"><strong>Notifications</strong><span>{unreadCount} unread</span></div>
        {loadError ? <p className="notification-empty" role="alert">{loadError}</p> : notifications.length === 0 ? <p className="notification-empty">You’re all caught up.</p> : notifications.map((item) => (
          <div className={`notification-item ${item.isRead ? "" : "unread"}`} key={item._id}>
            <span className="notification-dot" />
            <div><p>{item.message}</p><small>{timeAgo(item.createdAt)}</small></div>
          </div>
        ))}
        <Link className="notification-all-link" to="/notifications">View all notifications</Link>
      </div>
    </details>
  );
}
