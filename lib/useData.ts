import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "./api";

/** Loads one API path. Everything it holds belongs to that path (that shop): a new path starts from nothing, never from the previous shop's data. */
export function useData<T>(path: string | null, every = 0) {
  const [state, setState] = useState<{ path: string | null; data: T | null; error: ApiError | null; loading: boolean }>({ path, data: null, error: null, loading: path !== null });
  const current = useRef(path);
  current.current = path;
  const load = useCallback(async () => {
    if (!path) return;
    try {
      const data = await api<T>(path);
      if (current.current === path) setState({ path, data, error: null, loading: false });
    } catch (failure) {
      if (current.current === path) setState((before) => ({ path, data: before.path === path ? before.data : null, error: failure as ApiError, loading: false }));
    }
  }, [path]);
  useEffect(() => {
    setState({ path, data: null, error: null, loading: path !== null });
    void load();
    if (!every || !path) return;
    const timer = setInterval(() => void load(), every);
    return () => clearInterval(timer);
  }, [path, every, load]);
  const mine = state.path === path;
  return { data: mine ? state.data : null, error: mine ? state.error : null, loading: !mine || state.loading, refresh: load };
}
