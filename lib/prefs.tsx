// How the app looks, moves and speaks. The choices belong to the account: kept on the phone, sent to StarScale, and read again while the app
// is open, so that a change made by an assistant or on another phone shows by itself. English is the source language (lib/i18n.ts).
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getCalendars, getLocales } from "expo-localization";
import * as Haptics from "expo-haptics";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Appearance, AppState, useColorScheme } from "react-native";
import { oldAlertPrefs } from "./alertPrefs";
import { api, hasToken, setLanguage } from "./api";
import { translate, type Locale, locales } from "./i18n";
import { saving } from "./power";
import { change, clean, defaults, flat, TABS, undoOf, write, type AppSettings, type Value } from "./settings-rules";

export type Mode = AppSettings["theme"];

// The brand: electric blue, sky, night blue and warm paper (starscale-art-direction).
const base = {
  light: { bg: "#F3F1EB", card: "#FBFAF6", ink: "#111318", muted: "#555A66", rule: "#CFCABD", blue: "#2047FD", sky: "#71B9FF", ok: "#15803D", warn: "#B45309", danger: "#B3261E", onBlue: "#FFFFFF" },
  dark: { bg: "#0C0E13", card: "#14171E", ink: "#F3F1EB", muted: "#A4A9B6", rule: "#262B38", blue: "#3A5CFF", sky: "#71B9FF", ok: "#34D399", warn: "#FBBF24", danger: "#FF8A80", onBlue: "#FFFFFF" },
};
export type Palette = typeof base.light;
/** The accent stays inside the brand: the four colours of the board. White or night text on it reads at 4.5:1 at least. */
export const accents: Record<AppSettings["accent"], { light: Partial<Palette>; dark: Partial<Palette>; tone: string }> = {
  electric: { light: {}, dark: {}, tone: "#2047FD" },
  night: { light: { blue: "#142CB3" }, dark: { blue: "#8FA2FF", onBlue: "#0C0E13" }, tone: "#142CB3" },
  sky: { light: { blue: "#1766C2" }, dark: { blue: "#71B9FF", onBlue: "#0C0E13" }, tone: "#71B9FF" },
  ink: { light: { blue: "#111318", onBlue: "#F3F1EB" }, dark: { blue: "#F3F1EB", onBlue: "#111318" }, tone: "#111318" },
};

export type AssistantChange = { id: string; at: string; before: Record<string, Value>; after: Record<string, Value>; undone: boolean };
type Answer = { settings: AppSettings | null; revision: number; changes?: AssistantChange[]; fresh?: string | null; open?: string[] };
type Prefs = {
  settings: AppSettings; /** Changes the lines given, by path: { theme: "dark", "quiet.on": true }. */ set: (changes: Record<string, unknown>) => void;
  /** Pages this account may open. */ open: readonly string[];
  /** What an assistant changed, and the change nobody looked at yet. */ changes: AssistantChange[]; fresh: AssistantChange | null; undo: (id: string) => Promise<void>; seen: () => void; sync: () => Promise<void>;
  mode: Mode; setMode: (mode: Mode) => void; locale: Locale; setLocale: (locale: Locale) => void; colors: Palette; dark: boolean;
  /** What moves: everything, little, or nothing (chosen here, asked by the phone, or battery saver). */ motion: AppSettings["motion"];
  /** Spacing, tighter when the person asked for a dense screen. */ gap: (value: number) => number;
  buzz: (kind?: "tick" | "tap" | "done" | "oops") => void;
  t: (text: string, params?: Record<string, string | number>) => string;
};
const Context = createContext<Prefs | null>(null);
const KEPT = "app-settings", WAITING = "app-settings-waiting";
const zone = () => getCalendars()[0]?.timeZone ?? "UTC";

/** The settings of this phone; those of an earlier version of the app are taken over once. */
async function kept(): Promise<AppSettings> {
  const raw = await AsyncStorage.getItem(KEPT);
  if (raw) return clean(JSON.parse(raw));
  const [mode, locale] = (await AsyncStorage.multiGet(["mode", "locale"])).map((item) => item[1]);
  const old = await oldAlertPrefs(), tag = locale ?? getLocales()[0]?.languageCode ?? "en";
  const sound = (kind: "sale" | "tracking") => (old?.sounds?.[kind] === "custom" ? "device" : old?.sounds?.[kind]);
  return clean({
    ...(mode ? { theme: mode } : {}), language: locales.includes(tag as Locale) ? tag : "en", quiet: { zone: zone() },
    // StarFlow alerts used to follow the tracking ones.
    ...(old ? { alerts: { sale: { on: old.enabled?.sale, sound: sound("sale"), vibrate: old.vibrate?.sale }, tracking: { on: old.enabled?.tracking, sound: sound("tracking"), vibrate: old.vibrate?.tracking }, flow: { sound: sound("tracking"), vibrate: old.vibrate?.tracking } } } : {}),
  });
}

export function PrefsProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [changes, setChanges] = useState<AssistantChange[]>([]);
  const [fresh, setFresh] = useState<string | null>(null);
  const [open, setOpen] = useState<readonly string[]>(TABS);
  const [reduced, setReduced] = useState(false);
  const [low, setLow] = useState(false);
  const now = useRef(settings), waiting = useRef<Record<string, unknown>>({}), timer = useRef<ReturnType<typeof setTimeout> | null>(null), busy = useRef(false);

  const keep = useCallback((next: AppSettings) => { now.current = next; setSettings((before) => (JSON.stringify(before) === JSON.stringify(next) ? before : next)); void AsyncStorage.setItem(KEPT, JSON.stringify(next)); }, []);
  const sync = useCallback(async () => {
    if (!hasToken() || !now.current || busy.current) return;
    busy.current = true;
    try {
      // What was changed here goes first, even when it was changed without a connection.
      const sent = waiting.current;
      if (Object.keys(sent).length) {
        try { await api<Answer>("/api/mobile/v1/settings", { method: "PUT", body: { changes: sent } }); } catch (failure) { if ((failure as { status: number }).status === 0 || (failure as { status: number }).status >= 500) return; }
        for (const [path, value] of Object.entries(sent)) if (waiting.current[path] === value) delete waiting.current[path];
        void AsyncStorage.setItem(WAITING, JSON.stringify(waiting.current));
      }
      const answer = await api<Answer>("/api/mobile/v1/settings");
      const settings = answer.settings ?? (await api<Answer>("/api/mobile/v1/settings", { method: "PUT", body: { changes: flat(now.current), first: true } })).settings!;
      keep(write(clean(settings), waiting.current));
      setChanges(answer.changes ?? []); setFresh(answer.fresh ?? null);
      if (answer.open) { const pages = answer.open; setOpen((before) => (before.join() === pages.join() ? before : pages)); void AsyncStorage.setItem("app-open", JSON.stringify(pages)); }
    } catch { /* No connection, or a server older than this app: the phone goes on with what it has. */ } finally { busy.current = false; }
  }, [keep]);
  const set = useCallback((asked: Record<string, unknown>) => {
    if (!now.current) return;
    const { next, after } = change(now.current, asked);
    if (!Object.keys(after).length) return;
    keep(next);
    waiting.current = { ...waiting.current, ...after };
    void AsyncStorage.setItem(WAITING, JSON.stringify(waiting.current));
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void sync(), 500);
  }, [keep, sync]);

  useEffect(() => {
    void Promise.all([kept(), AsyncStorage.getItem(WAITING), AsyncStorage.getItem("app-open")]).then(([mine, left, pages]) => {
      if (left) waiting.current = JSON.parse(left) as Record<string, unknown>;
      if (pages) setOpen(JSON.parse(pages) as string[]);
      keep(mine);
      void sync();
    });
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduced);
    const motion = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduced);
    const again = () => { setLow(saving()); void sync(); };
    again();
    const app = AppState.addEventListener("change", (state) => { if (state === "active") again(); });
    const every = setInterval(() => { if (AppState.currentState === "active") again(); }, 20_000);
    return () => { motion.remove(); app.remove(); clearInterval(every); };
  }, [keep, sync]);

  const locale = (settings ?? defaults).language;
  setLanguage(locale);
  // The phone's own bars and dialogs take the theme chosen here.
  const theme = settings?.theme;
  useEffect(() => { if (theme) Appearance.setColorScheme(theme === "system" ? "unspecified" : theme); }, [theme]);

  const value = useMemo<Prefs | null>(() => {
    if (!settings) return null;
    const dark = settings.theme === "system" ? system === "dark" : settings.theme === "dark", kind = dark ? "dark" : "light";
    return {
      settings, set, open, changes, sync, dark, locale, mode: settings.theme,
      fresh: changes.find((item) => item.id === fresh) ?? null,
      seen: () => { setFresh(null); void api("/api/mobile/v1/settings", { body: { action: "seen" } }).catch(() => undefined); },
      undo: async (id) => {
        const one = changes.find((item) => item.id === id);
        if (one && now.current) keep(write(now.current, undoOf(now.current, one.before, one.after)));
        setFresh(null); setChanges((list) => list.map((item) => (item.id === id ? { ...item, undone: true } : item)));
        await api("/api/mobile/v1/settings", { body: { action: "undo", id } }).catch(() => undefined);
        await sync();
      },
      colors: { ...base[kind], ...accents[settings.accent][kind] },
      motion: reduced || low ? "off" : settings.motion,
      gap: (size) => (settings.density === "compact" ? Math.round(size * 0.68) : size),
      buzz: (how = "tap") => {
        if (!settings.haptics) return;
        if (how === "tick") void Haptics.selectionAsync();
        else if (how === "tap") void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        else void Haptics.notificationAsync(how === "done" ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
      },
      setMode: (theme) => set({ theme }), setLocale: (language) => set({ language }),
      t: (text, params) => translate(locale, text, params),
    };
  }, [settings, set, open, changes, fresh, sync, keep, system, reduced, low, locale]);
  // One frame at the very start, under the splash screen, while the phone reads its own choices.
  return value ? <Context value={value}>{children}</Context> : null;
}

export function usePrefs() {
  const value = useContext(Context);
  if (!value) throw new Error("PrefsProvider is missing");
  return value;
}

/** Inter Bold carries the structure, Instrument Serif Italic the editorial accent (starscale-art-direction). */
export const font = { bold: "Inter_700Bold", medium: "Inter_500Medium", regular: "Inter_400Regular", serif: "InstrumentSerif_400Regular_Italic" } as const;
