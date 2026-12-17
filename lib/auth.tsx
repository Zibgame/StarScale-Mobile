// Signing in = pairing this phone from the website, where the person is already signed in (Google, e-mail, whatever they use there).
// The website hands the app a one-time code; the app trades it for its own revocable token and keeps it in SecureStore.
import * as Application from "expo-application";
import * as Device from "expo-device";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api, loadToken, saveToken, setUnauthorizedHandler } from "./api";
import { API, LINK_SCHEME } from "./config";

WebBrowser.maybeCompleteAuthSession();

type Status = "loading" | "out" | "in";
type Auth = { status: Status; busy: boolean; error: string | null; connect: () => Promise<void>; signOut: () => Promise<void>; deviceName: string };
const Context = createContext<Auth | null>(null);

export const phoneName = () => Device.deviceName || Device.modelName || "Phone";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const used = useRef(new Set<string>());

  useEffect(() => {
    setUnauthorizedHandler(() => { void saveToken(null); setStatus("out"); });
    void loadToken().then((value) => setStatus(value ? "in" : "out"));
  }, []);

  const finish = useCallback(async (url: string) => {
    const code = new URL(url).searchParams.get("code");
    if (!code || used.current.has(code)) return;
    used.current.add(code);
    setBusy(true);
    try {
      const done = await api<{ token: string }>("/api/mobile/v1/pair", { body: { code, name: phoneName(), model: Device.modelName ?? "", platform: "android" } });
      await saveToken(done.token);
      setError(null);
      setStatus("in");
    } catch (failure) {
      setError((failure as Error).message === "offline" ? "offline" : "expired");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    // The link can also reach the app from outside the browser session (another browser, a restored task).
    const subscription = Linking.addEventListener("url", ({ url }) => { if (url.startsWith(LINK_SCHEME)) void finish(url); });
    return () => subscription.remove();
  }, [finish]);

  const connect = useCallback(async () => {
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      const result = await WebBrowser.openAuthSessionAsync(`${API}/mobile/link?name=${encodeURIComponent(phoneName())}`, LINK_SCHEME);
      if (result.type === "success") await finish(result.url);
    } finally {
      setBusy(false);
    }
  }, [busy, finish]);

  const signOut = useCallback(async () => {
    await api("/api/mobile/v1/devices?id=" + encodeURIComponent((await currentDeviceId()) ?? ""), { method: "DELETE" }).catch(() => undefined);
    await saveToken(null);
    setStatus("out");
  }, []);

  const value = useMemo(() => ({ status, busy, error, connect, signOut, deviceName: phoneName() }), [status, busy, error, connect, signOut]);
  return <Context value={value}>{children}</Context>;
}

async function currentDeviceId() {
  const list = await api<{ devices: { id: string; current: boolean }[] }>("/api/mobile/v1/devices");
  return list.devices.find((item) => item.current)?.id ?? null;
}

export const appVersion = () => Application.nativeApplicationVersion ?? "";
export function useAuth() {
  const value = useContext(Context);
  if (!value) throw new Error("AuthProvider is missing");
  return value;
}
