// What the person chose for alerts: a tone, vibration, and which shops notify. Kept on the phone and mirrored to the server,
// which needs the tone and language to address the right Android channel and to word the push.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";
import { api, hasToken } from "./api";

export const tones = ["kaching", "aurora", "pulse", "glass", "drop", "beam", "system", "silent"] as const;
export type Tone = (typeof tones)[number] | "custom" | `srv:${string}`;
export type CustomTone = { id: string; uri: string; name: string };
export type Kind = "sale" | "tracking";
export type AlertPrefs = { enabled: Record<Kind, boolean>; sounds: Record<Kind, Tone>; vibrate: Record<Kind, boolean>; shops: Record<string, Partial<Record<Kind, boolean>> & { tones?: Partial<Record<Kind, Tone>> }>; hideAmount: boolean; customTone?: CustomTone; installed?: Record<string, CustomTone & { version: number }> };
export const defaults: AlertPrefs = { enabled: { sale: true, tracking: true }, sounds: { sale: "kaching", tracking: "pulse" }, vibrate: { sale: true, tracking: true }, shops: {}, hideAmount: false };

let cached: AlertPrefs | null = null;
export async function readAlertPrefs(): Promise<AlertPrefs> {
  if (cached) return cached;
  const raw = await AsyncStorage.getItem("alert-prefs");
  cached = raw ? { ...defaults, ...(JSON.parse(raw) as Partial<AlertPrefs>) } : defaults;
  return cached;
}

export async function syncAlertPrefs(prefs: AlertPrefs, lang: string) {
  if (!hasToken()) return;
  await api("/api/mobile/v1/device", { method: "PUT", body: { prefs: { shops: prefs.shops, lang, sounds: prefs.sounds, vibrate: prefs.vibrate, enabled: prefs.enabled, customToneId: prefs.customTone?.id, installed: Object.fromEntries(Object.entries(prefs.installed ?? {}).map(([key, value]) => [key, value.id])) } } }).catch(() => undefined);
}

export function useAlertPrefs(lang: string) {
  const [prefs, setPrefs] = useState<AlertPrefs>(defaults);
  useEffect(() => { void readAlertPrefs().then(setPrefs); }, []);
  const update = useCallback((change: (before: AlertPrefs) => AlertPrefs) => {
    setPrefs((before) => {
      const next = change(before);
      cached = next;
      void AsyncStorage.setItem("alert-prefs", JSON.stringify(next));
      void syncAlertPrefs(next, lang);
      return next;
    });
  }, [lang]);
  return { prefs, update };
}

export const toneFor = (prefs: AlertPrefs, shop: string | undefined, kind: Kind): Tone => (shop && prefs.shops[shop]?.tones?.[kind]) || prefs.sounds[kind];
/** The installed sound behind a "custom" or catalogue tone (undefined for the built-in ones). */
export const customFor = (prefs: AlertPrefs, tone: Tone): CustomTone | undefined => (tone === "custom" ? prefs.customTone : tone.startsWith("srv:") ? prefs.installed?.[tone.slice(4)] : undefined);

export const shopWants = (prefs: AlertPrefs, shop: string, kind: Kind) => prefs.enabled[kind] !== false && prefs.shops[shop]?.[kind] !== false;
