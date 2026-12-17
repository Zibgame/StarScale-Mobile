import { useCallback, useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { api, ApiError } from "./api";

// What each path answered last time: the screen shows it at once and refreshes behind it (so a reopened app is never blank).
const memory = new Map<string, unknown>();

/** Loads one API path. Everything it holds belongs to that path (that shop): a new path starts from nothing, never from the previous shop's data. */
export function useData<T>(path: string | null, every = 0) {
  const [state, setState] = useState<{ path: string | null; data: T | null; error: ApiError | null; loading: boolean }>({ path, data: path && memory.has(path) ? (memory.get(path) as T) : null, error: null, loading: path !== null && !memory.has(path) });
  const current = useRef(path);
  current.current = path;
  const load = useCallback(async () => {
    if (!path) return;
    try {
      const data = await api<T>(path);
      memory.set(path, data);
      void AsyncStorage.setItem(`cache:${path}`, JSON.stringify(data)).catch(() => undefined);
      if (current.current === path) setState({ path, data, error: null, loading: false });
    } catch (failure) {
      if (current.current === path) setState((before) => ({ path, data: before.path === path ? before.data : null, error: failure as ApiError, loading: false }));
    }
  }, [path]);
  useEffect(() => {
    const remembered = path ? memory.get(path) : undefined;
    setState({ path, data: (remembered as T | undefined) ?? null, error: null, loading: path !== null && remembered === undefined });
    if (path && remembered === undefined) void AsyncStorage.getItem(`cache:${path}`).then((raw) => { if (raw && current.current === path) setState((before) => (before.data === null && before.path === path ? { ...before, data: JSON.parse(raw) as T, loading: false } : before)); });
    void load();
    if (!every || !path) return;
    const timer = setInterval(() => void load(), every);
    return () => clearInterval(timer);
  }, [path, every, load]);
  const mine = state.path === path;
  return { data: mine ? state.data : null, error: mine ? state.error : null, loading: !mine || state.loading, refresh: load };
}
