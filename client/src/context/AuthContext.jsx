import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import api from "../services/api.js";

const AuthContext = createContext(null);
const TOKEN_KEY = "devtask.session";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    window.sessionStorage.removeItem(TOKEN_KEY);
    setUser(null);
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => clearSession();
    window.addEventListener("devtask:unauthorized", handleUnauthorized);
    return () => window.removeEventListener("devtask:unauthorized", handleUnauthorized);
  }, [clearSession]);

  useEffect(() => {
    const token = window.sessionStorage.getItem(TOKEN_KEY);
    if (!token) {
      setLoading(false);
      return undefined;
    }

    let active = true;
    api.get("/auth/me")
      .then(({ data }) => {
        if (active) setUser(data.data.user);
      })
      .catch(() => {
        if (active) clearSession();
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [clearSession]);

  const establishSession = useCallback(({ token, user: authenticatedUser }) => {
    window.sessionStorage.setItem(TOKEN_KEY, token);
    setUser(authenticatedUser);
  }, []);

  const login = useCallback(async (credentials) => {
    const { data } = await api.post("/auth/login", credentials);
    establishSession(data.data);
    return data.data.user;
  }, [establishSession]);

  const register = useCallback(async (details) => {
    const { data } = await api.post("/auth/register", details);
    establishSession(data.data);
    return data.data.user;
  }, [establishSession]);

  const logout = useCallback(async () => {
    try {
      if (window.sessionStorage.getItem(TOKEN_KEY)) await api.post("/auth/logout");
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const updateProfile = useCallback(async (updates) => {
    const { data } = await api.patch("/auth/profile", updates);
    setUser(data.data.user);
    return data.data.user;
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, register, logout, updateProfile }),
    [user, loading, login, register, logout, updateProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider.");
  return context;
}

export { TOKEN_KEY };
