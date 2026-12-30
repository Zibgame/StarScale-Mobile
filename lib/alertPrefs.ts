// The sounds of alerts on THIS phone: the files installed on it, and what one shop was given of its own. What rings for every shop is a
// setting of the account (lib/prefs.tsx). Both are told to the server, which chooses the Android channel of each push.
import { dotted, written } from "@/lib/notice";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { requireOptionalNativeModule } from "expo";
import { useSyncExternalStore } from "react";
import { api, hasToken } from "./api";
import { BUILT_IN, EXTRA_SOUNDS, type AmountChoice, type Alert, type AppSettings, type ExtraSound } from "./settings-rules";

export const tones = BUILT_IN;
export type Tone = (typeof tones)[number] | "custom" | `srv:${string}`;
export type CustomTone = { id: string; uri: string; name: string };
export type Kind = "sale" | "tracking";
type Installed = Record<string, CustomTone & { version: number }>;
export type AlertPrefs = { shops: Record<string, Partial<Record<Kind, boolean>> & { tones?: Partial<Record<Kind, Tone>>; amount?: AmountChoice }>; customTone?: CustomTone; installed?: Installed; /** By sound as its channels name it: the files holding 2, 3, 4 and 5 rings, for an order of several articles. */ chords?: Record<string, string[]> };
/** What the versions before the settings of the account kept here too. */
type Old = AlertPrefs & { enabled?: Record<Kind, boolean>; sounds?: Record<Kind, string>; vibrate?: Record<Kind, boolean> };

let prefs: AlertPrefs = { shops: {} }, ready: Promise<Old | null> | null = null;
const listeners = new Set<() => void>();
const load = () => (ready ??= AsyncStorage.getItem("alert-prefs").then((raw) => {
  const old = raw ? (JSON.parse(raw) as Old) : null;
  if (old) { prefs = { ...old, shops: old.shops ?? {} }; listeners.forEach((tell) => tell()); }
  return old;
}));
export const oldAlertPrefs = load;
export const readAlertPrefs = async () => { await load(); return prefs; };
export const updateAlertPrefs = (change: (before: AlertPrefs) => AlertPrefs) => {
  prefs = change(prefs);
  void AsyncStorage.setItem("alert-prefs", JSON.stringify(prefs));
  listeners.forEach((tell) => tell());
};
export function useAlertPrefs() {
  const now = useSyncExternalStore((tell) => { listeners.add(tell); return () => listeners.delete(tell); }, () => prefs);
  return { prefs: now, update: updateAlertPrefs };
}

/** One shop may have its own on this phone; for the others it is a setting of the account, the same as on the site. */
export const amountFor = (at: AlertPrefs, settings: AppSettings, shop: string | undefined): AmountChoice => (shop && at.shops[shop]?.amount) || settings.saleAmount;
/** The sample sale of the designer with the amount this phone asked for. */
export const shownAs = <T extends { parts: { amount: string }; amounts?: Record<AmountChoice, { amount: string; noCost?: boolean }> }>(data: T, choice: AmountChoice, title: readonly string[], dot: boolean): T =>
  (data.amounts ? { ...data, parts: { ...data.parts, amount: written(dotted(data.amounts[choice].amount, dot && !data.amounts[choice].noCost), title, data.amounts[choice].noCost) } } : data);

/** 1 when this build draws the designed notifications itself (logo, pictures). Older builds receive an ordinary one with the designed words. */
export const drawsNotices = (() => { try { return requireOptionalNativeModule<{ noticeVersion?: () => number }>("StarScaleAlertSounds")?.noticeVersion?.() ?? 0; } catch { return 0; } })();

const isExtra = (sound: string): sound is ExtraSound => Object.hasOwn(EXTRA_SOUNDS, sound);
/** The name a sound of the settings has on this phone; the closest built-in one while it is not installed. */
export function toneOf(at: AlertPrefs, sound: string): Tone {
  if (isExtra(sound)) return at.installed?.[EXTRA_SOUNDS[sound].id] ? `srv:${EXTRA_SOUNDS[sound].id}` : EXTRA_SOUNDS[sound].like;
  if (sound === "device") return at.customTone ? "custom" : "aurora";
  if (sound.startsWith("srv:")) return at.installed?.[sound.slice(4)] ? (sound as Tone) : "aurora";
  return sound as Tone;
}
export const toneFor = (at: AlertPrefs, settings: AppSettings, shop: string | undefined, kind: Kind): Tone => (shop && at.shops[shop]?.tones?.[kind]) || toneOf(at, settings.alerts[kind].sound);
/** The installed file behind a tone (undefined for the built-in ones). */
export const customFor = (at: AlertPrefs, tone: Tone): CustomTone | undefined => (tone === "custom" ? at.customTone : tone.startsWith("srv:") ? at.installed?.[tone.slice(4)] : undefined);
export const shopWants = (at: AlertPrefs, settings: AppSettings, shop: string, kind: Kind) => settings.alerts[kind].on && at.shops[shop]?.[kind] !== false;

/** Tells the server what this phone can play. The lines of the account are repeated for a server that would not know them. */
export async function syncAlertPrefs(settings: AppSettings) {
  if (!hasToken()) return;
  const now = await readAlertPrefs(), line = <T,>(of: (kind: Alert) => T) => ({ sale: of("sale"), tracking: of("tracking") });
  await api("/api/mobile/v1/device", { method: "PUT", body: { prefs: {
    shops: now.shops, lang: settings.language, sounds: line((kind) => toneOf(now, settings.alerts[kind].sound)), vibrate: line((kind) => settings.alerts[kind].vibrate), enabled: line((kind) => settings.alerts[kind].on),
    customToneId: now.customTone?.id, installed: Object.fromEntries(Object.entries(now.installed ?? {}).map(([key, value]) => [key, value.id])), chords: now.chords ?? {}, ...(drawsNotices ? { notice: drawsNotices } : {}),
  } } }).catch(() => undefined);
}
