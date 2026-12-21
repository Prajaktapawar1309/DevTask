import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { io } from "socket.io-client";
import { useAuth, TOKEN_KEY } from "./AuthContext.jsx";

const SocketContext = createContext({ connected: false });

export function SocketProvider({ children }) {
  const { user } = useAuth();
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const token = window.sessionStorage.getItem(TOKEN_KEY);
    if (!user || !token) {
      setConnected(false);
      return undefined;
    }

    const socket = io(import.meta.env.VITE_SOCKET_URL || "http://localhost:5000", {
      auth: { token },
      transports: ["websocket", "polling"],
      reconnection: true,
    });

    const refresh = (detail) => window.dispatchEvent(new CustomEvent("devtask:data-refresh", { detail }));
    socket.on("connect", () => {
      setConnected(true);
      refresh({ reason: "reconnected" });
    });
    socket.on("disconnect", () => setConnected(false));
    socket.on("connect_error", () => setConnected(false));
    socket.on("notification:new", (notification) => {
      window.dispatchEvent(new CustomEvent("devtask:notification", { detail: notification }));
      refresh({ reason: "notification" });
    });
    socket.on("notification:read", refresh);
    socket.on("notification:read-all", refresh);
    socket.on("task:changed", refresh);
    socket.on("project:updated", refresh);
    socket.on("dashboard:refresh", refresh);

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      setConnected(false);
    };
  }, [user]);

  const value = useMemo(() => ({ connected }), [connected]);
  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

export function useSocket() {
  return useContext(SocketContext);
}
