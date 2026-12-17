// Android channels (one per alert type, tone and vibration choice: a channel's sound cannot change once created), push registration,
// the history behind the bell, and the local test that works even when the server has no push configured yet.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createAudioPlayer } from "expo-audio";
import * as Device from "expo-device";
import * as Haptics from "expo-haptics";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { api, hasToken } from "./api";
import { tones, type Kind, type Tone } from "./alertPrefs";

export const toneFiles: Record<Exclude<Tone, "system" | "silent">, number> = {
  kaching: require("../assets/sounds/kaching.wav"),
  aurora: require("../assets/sounds/aurora.wav"),
  pulse: require("../assets/sounds/pulse.wav"),
  glass: require("../assets/sounds/glass.wav"),
  drop: require("../assets/sounds/drop.wav"),
  beam: require("../assets/sounds/beam.wav"),
};

export const channelId = (kind: Kind, tone: Tone, vibrate: boolean) => `${kind}-${tone}-${vibrate ? "v" : "q"}`;

export async function createChannels() {
  if (Platform.OS !== "android") return;
  for (const kind of ["sale", "tracking"] as const) {
    for (const tone of tones) {
      for (const vibrate of [true, false]) {
        await Notifications.setNotificationChannelAsync(channelId(kind, tone, vibrate), {
          name: `${kind === "sale" ? "Sales" : "Tracking"} · ${tone}${vibrate ? "" : " · no vibration"}`,
          importance: Notifications.AndroidImportance.HIGH,
          sound: tone === "silent" ? null : tone === "system" ? "default" : `${tone}.wav`,
          vibrationPattern: vibrate ? [0, 250, 120, 250] : [0],
          enableVibrate: vibrate,
          lightColor: "#2047FD",
        });
      }
    }
  }
}

/** Plays the tone in the app so the person can hear it before choosing. */
export function preview(tone: Tone, vibrate: boolean) {
  if (vibrate) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  if (tone === "silent" || tone === "system") return;
  const player = createAudioPlayer(toneFiles[tone]);
  player.play();
  setTimeout(() => player.remove(), 3000);
}

export const pushRegistered = async () => (await AsyncStorage.getItem("push-registered")) === "1";

export type Entry = { id: string; kind: Kind | "test"; title: string; body: string; at: number };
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
    const kind = (content.data?.kind as Entry["kind"]) ?? "test";
    void remember({ id: notification.request.identifier, kind, title: content.title ?? "", body: content.body ?? "", at: Date.now() });
  });
  return () => received.remove();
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
export async function testLocal(kind: Kind, tone: Tone, vibrate: boolean, title: string, body: string) {
  const asked = await Notifications.requestPermissionsAsync();
  if (!asked.granted) return false;
  await Notifications.scheduleNotificationAsync({ content: { title, body, data: { kind }, sound: tone !== "silent" }, trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 1, channelId: channelId(kind, tone, vibrate) } });
  return true;
}
