// Android channels (one per alert type, tone and vibration choice: a channel's sound cannot change once created), push registration,
// the history behind the bell, and the local test that works even when the server has no push configured yet.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Asset } from "expo-asset";
import { createAudioPlayer } from "expo-audio";
import * as Device from "expo-device";
import * as DocumentPicker from "expo-document-picker";
import { requireOptionalNativeModule } from "expo";
import * as FileSystem from "expo-file-system";
import * as Haptics from "expo-haptics";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { api, authHeader, hasToken } from "./api";
import { CHORDS, chord, readWave } from "./chords";
import { API } from "./config";
import { customFor, readAlertPrefs, syncAlertPrefs, toneFor, tones, updateAlertPrefs, type AlertPrefs, type CustomTone, type Kind, type Tone } from "./alertPrefs";
import { ALERTS, EXTRA_SOUNDS, type Alert, type AppSettings, type ExtraSound } from "./settings-rules";

/** Made by scripts/make-tones.mjs; installed on the phone when one is chosen. */
const extraFiles: Record<ExtraSound, number> = {
  dawn: require("../assets/tones/dawn.wav"), marimba: require("../assets/tones/marimba.wav"), harp: require("../assets/tones/harp.wav"), bubble: require("../assets/tones/bubble.wav"),
  comet: require("../assets/tones/comet.wav"), bell: require("../assets/tones/bell.wav"), tick: require("../assets/tones/tick.wav"), bloom: require("../assets/tones/bloom.wav"),
};
const inApp = { done: require("../assets/tones/ui-done.wav"), go: require("../assets/tones/ui-go.wav"), oops: require("../assets/tones/ui-oops.wav") } as const;

export const toneFiles: Record<string, number> = {
  kaching: require("../assets/sounds/kaching.wav"),
  aurora: require("../assets/sounds/aurora.wav"),
  pulse: require("../assets/sounds/pulse.wav"),
  glass: require("../assets/sounds/glass.wav"),
  drop: require("../assets/sounds/drop.wav"),
  beam: require("../assets/sounds/beam.wav"),
};

export const channelId = (kind: Kind, tone: Tone, vibrate: boolean, custom?: CustomTone) => {
  const sound = tone === "custom" || tone.startsWith("srv:") ? (custom ? `custom-${custom.id}` : "aurora") : tone;
  const base = `${kind}-${sound}-${vibrate ? "v" : "q"}`;
  // Android never changes a channel after it was created, so a channel that once came out without its sound stays mute for ever.
  // Built-in tones live on revision 2 channels; custom ones are created, with their own id, by the native module.
  return sound.startsWith("custom-") ? base : `${base}-${CHANNEL_REV}`;
};
const CHANNEL_REV = "r2";

const customSounds = Platform.OS === "android" && Number(Platform.Version) >= 29
  ? requireOptionalNativeModule<{ installSoundAsync: (uri: string, extension: string) => Promise<{ id: string; uri: string }> }>("StarScaleAlertSounds")
  : null;
export const canImportTone = Boolean(customSounds);

export async function importTone(): Promise<CustomTone | null> {
  if (!customSounds) return null;
  const result = await DocumentPicker.getDocumentAsync({ type: "audio/*", copyToCacheDirectory: true });
  if (result.canceled) return null;
  const file = result.assets[0];
  const extension = file?.name.split(".").at(-1)?.toLowerCase();
  if (!file || !extension || (file.size ?? 0) > 10 * 1024 * 1024) throw new Error("Invalid audio file");
  return { ...(await customSounds.installSoundAsync(file.uri, extension)), name: file.name };
}

/** A tone from the control room's catalogue: downloaded once, then installed like a custom sound so the phone can use it on a channel. */
export async function installServerTone(serverId: string, ext: string, version: number, name: string): Promise<(CustomTone & { version: number }) | null> {
  if (!customSounds) return null;
  const file = new FileSystem.File(FileSystem.Paths.cache, `tone-${serverId}.${ext}`);
  if (file.exists) file.delete();
  const downloaded = await FileSystem.File.downloadFileAsync(`${API}/api/mobile/v1/tones?id=${serverId}`, file, { headers: authHeader() });
  return { ...(await customSounds.installSoundAsync(downloaded.uri, ext)), name, version };
}

/** The new sounds chosen in the settings, here or by an assistant, are installed one by one; the phone then says what it holds. */
let installing = false;
export async function readySounds(settings: AppSettings) {
  if (installing) return;
  installing = true;
  try {
    for (const kind of customSounds ? ALERTS : []) {
      const name = settings.alerts[kind].sound as ExtraSound;
      if (!Object.hasOwn(EXTRA_SOUNDS, name)) continue;
      const { id } = EXTRA_SOUNDS[name];
      if ((await readAlertPrefs()).installed?.[id]) continue;
      const file = await Asset.fromModule(extraFiles[name]).downloadAsync();
      const done = { ...(await customSounds!.installSoundAsync(file.localUri!, "wav")), name, version: 1 };
      updateAlertPrefs((before) => ({ ...before, installed: { ...before.installed, [id]: done } }));
    }
  } catch { /* The closest built-in sound plays; the next opening tries again. */ } finally { installing = false; }
  await syncAlertPrefs(settings);
  if (await readyChords(settings)) await syncAlertPrefs(settings);
}

/** The bytes of a sale sound as a WAV; null when it cannot be had (the seller's own file, a format the server does not read). */
async function waveOf(tone: Tone) {
  const extra = (Object.keys(EXTRA_SOUNDS) as ExtraSound[]).find((name) => tone === `srv:${EXTRA_SOUNDS[name].id}`), source = extra ? extraFiles[extra] : toneFiles[tone];
  if (source) return readWave(await new FileSystem.File((await Asset.fromModule(source).downloadAsync()).localUri!).bytes());
  if (!tone.startsWith("srv:")) return null;
  const file = new FileSystem.File(FileSystem.Paths.cache, `wave-${tone.slice(4)}.wav`);
  if (file.exists) file.delete();
  const id = tone.slice(4).replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
  const done = await FileSystem.File.downloadFileAsync(`${API}/api/mobile/v1/tones?id=${id}&as=wav`, file, { headers: authHeader() });
  try { return readWave(await done.bytes()); } finally { done.delete(); }
}
/** The sale sounds in use, each made into files of 2 to 5 rings, once. True when something was added. */
let mixing = false;
async function readyChords(settings: AppSettings) {
  if (!customSounds || mixing) return false;
  mixing = true;
  let added = false;
  try {
    const now: AlertPrefs = await readAlertPrefs();
    for (const tone of new Set([undefined, ...Object.keys(now.shops)].map((shop) => toneFor(now, settings, shop, "sale")))) {
      const custom = customFor(now, tone), key = custom ? `custom-${custom.id}` : tone;
      if (tone === "system" || tone === "silent" || now.chords?.[key]) continue;
      try {
        const wave = await waveOf(tone);
        if (!wave) continue;
        const ids: string[] = [];
        for (const rings of CHORDS) {
          const file = new FileSystem.File(FileSystem.Paths.cache, `chord-${rings}.wav`);
          if (file.exists) file.delete();
          file.create();
          await file.write(chord(wave, rings));
          const { id } = await customSounds.installSoundAsync(file.uri, "wav");
          file.delete();
          // The module makes channels for tracking too: these files only ever ring for a sale.
          for (const end of ["v", "q"]) await Notifications.deleteNotificationChannelAsync(`tracking-custom-${id}-${end}`).catch(() => undefined);
          ids.push(id);
        }
        updateAlertPrefs((before) => ({ ...before, chords: { ...before.chords, [key]: ids } }));
        added = true;
      } catch { /* This sound rings one alert at a time; the next opening tries again. */ }
    }
  } finally { mixing = false; }
  return added;
}

export async function createChannels() {
  // Once per phone: a channel cannot change after it was made.
  if (Platform.OS !== "android" || (await AsyncStorage.getItem("channels")) === CHANNEL_REV) return;
  for (const kind of ["sale", "tracking"] as const) {
    for (const tone of tones) {
      for (const vibrate of [true, false]) {
        // The channels of earlier versions are removed so none of them can answer with a wrong sound.
        await Notifications.deleteNotificationChannelAsync(`${kind}-${tone}-${vibrate ? "v" : "q"}`).catch(() => undefined);
        await Notifications.setNotificationChannelAsync(channelId(kind, tone, vibrate), {
          name: `${kind === "sale" ? "Sales" : "Tracking"} · ${tone}${vibrate ? "" : " · no vibration"}`,
          importance: Notifications.AndroidImportance.MAX,
          sound: tone === "silent" ? null : tone === "system" ? "default" : `${tone}.wav`,
          audioAttributes: { usage: Notifications.AndroidAudioUsage.NOTIFICATION, contentType: Notifications.AndroidAudioContentType.SONIFICATION },
          vibrationPattern: vibrate ? [0, 250, 120, 250] : [0],
          enableVibrate: vibrate,
          enableLights: true,
          lightColor: "#2047FD",
          showBadge: false,
          lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        });
      }
    }
  }
  await AsyncStorage.setItem("channels", CHANNEL_REV);
}

let playing: ReturnType<typeof createAudioPlayer> | null = null;
function play(source: number | string) {
  playing?.remove();
  const player = createAudioPlayer(source);
  playing = player;
  player.play();
  setTimeout(() => { if (playing === player) { playing = null; player.remove(); } }, 3000);
}
/** Plays a sound of the settings, so that the person hears it before choosing. `file`: where one that is not in the app lies. */
export function preview(sound: string, vibrate: boolean, file?: CustomTone) {
  if (vibrate) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  if (sound === "silent" || sound === "system") return;
  const source = file?.uri ?? extraFiles[sound as ExtraSound] ?? toneFiles[sound];
  if (source) play(source);
}
/** Small sounds inside the app, only when the person turned them on. */
export const chime = (settings: AppSettings, name: keyof typeof inApp) => { if (settings.appSounds) play(inApp[name]); };

export const pushRegistered = async () => (await AsyncStorage.getItem("push-registered")) === "1";

export type Entry = { id: string; kind: Kind | "test" | "flow" | "announcement"; title: string; body: string; at: number; /** The run a StarFlow alert is about, and its shop. */ store?: string; run?: string };
const HISTORY = "alert-history";
export const readHistory = async (): Promise<Entry[]> => JSON.parse((await AsyncStorage.getItem(HISTORY)) ?? "[]") as Entry[];
async function remember(entry: Entry) {
  const list = [entry, ...(await readHistory()).filter((item) => item.id !== entry.id)].slice(0, 100);
  await AsyncStorage.setItem(HISTORY, JSON.stringify(list));
}
export const clearHistory = () => AsyncStorage.removeItem(HISTORY);

export function listenForAlerts() {
  Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) });
  const received = Notifications.addNotificationReceivedListener((notification) => {
    const content = notification.request.content;
    // A silent signal for the widgets (it has no words) is not an alert.
    if (!content.title && !content.body) return;
    const kind = (content.data?.kind as Entry["kind"]) ?? "test";
    void remember({ id: notification.request.identifier, kind, title: content.title ?? "", body: content.body ?? "", at: Date.now(), ...(typeof content.data?.store === "string" ? { store: content.data.store } : {}), ...(typeof content.data?.run === "string" ? { run: content.data.run } : {}) });
  });
  return () => received.remove();
}

let touchedAlert = false;
/** True once the app was opened by an alert: it must not restart under the person who came to answer. */
export const openedByAlert = () => touchedAlert || Notifications.getLastNotificationResponse() !== null;

/** A touch on a StarFlow alert, whether the app was open, asleep or closed. Each touch is followed once. */
export function listenForTaps(open: (to: { store: string; run?: string }) => void) {
  let last = "";
  const follow = (response: Notifications.NotificationResponse | null) => {
    const data = response?.notification.request.content.data, id = response?.notification.request.identifier ?? "";
    if (response) touchedAlert = true;
    if (!response || data?.kind !== "flow" || typeof data.store !== "string" || id === last) return;
    last = id;
    Notifications.clearLastNotificationResponse();
    open({ store: data.store, run: typeof data.run === "string" ? data.run : undefined });
  };
  follow(Notifications.getLastNotificationResponse());
  const touched = Notifications.addNotificationResponseReceivedListener(follow);
  return () => touched.remove();
}

/** Asks for permission and registers this phone's push token. Without Firebase configured in the build, it says so instead of failing. */
export async function enablePush(): Promise<"ok" | "denied" | "unavailable"> {
  if (!Device.isDevice || !hasToken()) return "unavailable";
  const asked = await Notifications.requestPermissionsAsync();
  if (!asked.granted) return "denied";
  try {
    const token = await Notifications.getDevicePushTokenAsync();
    await api("/api/mobile/v1/device", { method: "PUT", body: { push_token: String(token.data) } });
    await AsyncStorage.setItem("push-registered", "1");
    return "ok";
  } catch {
    return "unavailable";
  }
}

/** A local alert: it proves the tone, the channel and the permission on this phone, whatever the server can send. */
export async function testLocal(alert: Alert, tone: Tone, vibrate: boolean, title: string, body: string, custom?: CustomTone) {
  const asked = await Notifications.requestPermissionsAsync(), kind: Kind = alert === "sale" ? "sale" : "tracking";
  if (!asked.granted) return false;
  await Notifications.scheduleNotificationAsync({ content: { title, body, data: { kind: alert === "sale" || alert === "tracking" ? alert : "test" }, sound: tone !== "silent" }, trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 1, channelId: channelId(kind, tone, vibrate, custom) } });
  return true;
}
