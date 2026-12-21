import { useCallback, useEffect, useState } from "react";
import api from "../services/api.js";

export default function useDashboard() {
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/dashboard");
      setDashboard(data.data);
      setError("");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Dashboard data could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    window.addEventListener("devtask:data-refresh", load);
    return () => window.removeEventListener("devtask:data-refresh", load);
  }, [load]);

  return { dashboard, loading, error, reload: load };
}
