import { useCallback, useEffect, useState } from "react";
import { api } from "../services/api";

const DEFAULT_USAGE = {
  limit: 20,
  used: 0,
  remaining: 20,
  window_hours: 3,
  is_exhausted: false,
  reset_at: null,
  reset_in_seconds: 0,
};

export function useUsageLimit(accessToken, isAuthenticated) {
  const [usage, setUsage] = useState(DEFAULT_USAGE);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [loading, setLoading] = useState(false);

  const applyUsage = useCallback((nextUsage) => {
    if (!nextUsage) return;
    setUsage(nextUsage);
    if (nextUsage.reset_at) {
      const diff = Math.max(
        0,
        Math.floor((new Date(nextUsage.reset_at).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(diff);
    } else {
      setSecondsLeft(nextUsage.reset_in_seconds || 0);
    }
  }, []);

  const refreshUsage = useCallback(async () => {
    if (!isAuthenticated || !accessToken) {
      setUsage(DEFAULT_USAGE);
      setSecondsLeft(0);
      return;
    }
    setLoading(true);
    try {
      const data = await api.getUsage(accessToken);
      if (data?.usage) applyUsage(data.usage);
    } catch {
      // Keep last known state
    } finally {
      setLoading(false);
    }
  }, [accessToken, isAuthenticated, applyUsage]);

  useEffect(() => {
    refreshUsage();
  }, [refreshUsage]);

  // Automatic countdown ticker that auto-refreshes when a rolling slot unlocks
  useEffect(() => {
    if (!isAuthenticated || !usage.reset_at) {
      return undefined;
    }
    const timer = setInterval(() => {
      const remaining = Math.max(
        0,
        Math.floor((new Date(usage.reset_at).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(remaining);
      if (remaining === 0) {
        refreshUsage();
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [isAuthenticated, usage.reset_at, refreshUsage]);

  return {
    usage,
    secondsLeft,
    loading,
    applyUsage,
    refreshUsage,
  };
}
