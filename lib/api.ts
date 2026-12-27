// One place that talks to StarScale. The token lives in SecureStore; a 401 signs the phone out locally.
import * as SecureStore from "expo-secure-store";
import { API } from "./config";

const KEY = "starscale.device-token";
let token: string | null = null;
let onUnauthorized: () => void = () => {};

export const setUnauthorizedHandler = (handler: () => void) => { onUnauthorized = handler; };
export async function loadToken() { if (process.env.EXPO_PUBLIC_DEMO === "1") return (token = "demo"); token = await SecureStore.getItemAsync(KEY); return token; }
export async function saveToken(value: string | null) {
  token = value;
  if (value) await SecureStore.setItemAsync(KEY, value); else await SecureStore.deleteItemAsync(KEY);
}
let language = "en";
/** What the server says when something goes wrong comes in this language. */
export const setLanguage = (locale: string) => { language = locale; };
export const hasToken = () => token !== null;
/** For the home-screen widgets, which read their figures by themselves while the app is closed. */
export const currentToken = () => token;

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

type Options = { method?: string; body?: unknown; form?: FormData; key?: string; signal?: AbortSignal };

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  if (process.env.EXPO_PUBLIC_DEMO === "1") { const { demo } = await import("./demo"); return (await demo(path, options)) as T; }
  const headers: Record<string, string> = { accept: "application/json", "accept-language": language };
  if (token) headers.authorization = `Bearer ${token}`;
  if (options.key) headers["idempotency-key"] = options.key;
  let body: BodyInit | undefined;
  if (options.form) body = options.form;
  else if (options.body !== undefined) { headers["content-type"] = "application/json"; body = JSON.stringify(options.body); }
  let response: Response;
  try {
    response = await fetch(`${API}${path}`, { method: options.method ?? (body ? "POST" : "GET"), headers, body, signal: options.signal });
  } catch {
    throw new ApiError(0, "offline");
  }
  const data = (await response.json().catch(() => ({}))) as { error?: string };
  if (response.status === 401 && token) onUnauthorized();
  if (!response.ok) throw new ApiError(response.status, data.error ?? `Error ${response.status}`);
  return data as T;
}

export const authHeader = (): Record<string, string> => (token ? { authorization: `Bearer ${token}` } : {});
