import { Bell, CheckCheck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import api from "../services/api.js";
import { useAuth } from "../context/AuthContext.jsx";

export default function NotificationsPage() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/notifications", { params: { limit: 100 } });
      setNotifications(data.data.notifications);
      setUnreadCount(data.data.unreadCount);
      setError("");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Notifications could not be loaded.");
    }
  }, []);

  useEffect(() => {
    load();
    const refresh = () => load();
    window.addEventListener("devtask:notification", refresh);
    window.addEventListener("devtask:data-refresh", refresh);
    return () => {
      window.removeEventListener("devtask:notification", refresh);
      window.removeEventListener("devtask:data-refresh", refresh);
    };
  }, [load, user]);

  async function markRead(id) {
    try {
      const { data } = await api.patch(`/notifications/${id}/read`);
      setNotifications((current) => current.map((item) => item._id === id ? data.data.notification : item));
      setUnreadCount((count) => Math.max(0, count - 1));
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Notification could not be marked as read.");
    }
  }

  async function markAllRead() {
    try {
      await api.patch("/notifications/read-all");
      setNotifications((current) => current.map((item) => ({ ...item, isRead: true })));
      setUnreadCount(0);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Notifications could not be updated.");
    }
  }

  return (
    <main className="module-page">
      <header className="module-heading"><div><p className="module-eyebrow">YOUR UPDATES</p><h1>Notifications</h1><p>Important changes from your projects and tasks.</p></div>{unreadCount > 0 && <button className="btn btn-light btn-sm notification-mark-all" type="button" onClick={markAllRead}><CheckCheck size={15} /> Mark all read</button>}</header>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      <section className="notification-page-card">
        {notifications.length === 0 ? <div className="module-empty"><span className="empty-icon"><Bell size={21} /></span><h2>Nothing new yet</h2><p>Updates about your projects and tasks will appear here.</p></div> : notifications.map((item) => (
          <article className={`notification-history-item ${item.isRead ? "" : "unread"}`} key={item._id}>
            <span className="notification-history-icon"><Bell size={16} /></span>
            <div className="notification-history-content"><strong>{item.message}</strong><small>{item.type.replaceAll("_", " ")} · {new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date(item.createdAt))}</small></div>
            {!item.isRead && <button className="text-action" type="button" onClick={() => markRead(item._id)}>Mark read</button>}
          </article>
        ))}
      </section>
    </main>
  );
}
