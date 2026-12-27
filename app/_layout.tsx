import { Inter_400Regular, Inter_500Medium, Inter_700Bold } from "@expo-google-fonts/inter";
import { InstrumentSerif_400Regular_Italic } from "@expo-google-fonts/instrument-serif";
import { useFonts } from "expo-font";
import { Stack, useRouter } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import * as Updates from "expo-updates";
import { useEffect, useRef } from "react";
import "react-native-reanimated";
import { AssistantNote } from "@/components/assistant";
import { createChannels, listenForAlerts, listenForTaps, openedByAlert, readySounds } from "@/lib/alerts";
import { AuthProvider, useAuth } from "@/lib/auth";
import { PrefsProvider, usePrefs } from "@/lib/prefs";
import { ShopsProvider } from "@/lib/shops";
import { useHomeWidgets } from "@/lib/widgets";

export { ErrorBoundary } from "expo-router";
void SplashScreen.preventAutoHideAsync();

function Shell() {
  const { dark, settings, motion, colors } = usePrefs();
  const { status } = useAuth();
  useHomeWidgets();
  const [fonts] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_700Bold, InstrumentSerif_400Regular_Italic });
  useEffect(() => { if (fonts && status !== "loading") void SplashScreen.hideAsync(); }, [fonts, status]);
  useEffect(() => { void createChannels(); return listenForAlerts(); }, []);
  // A touch on "Waiting for your OK" opens that run, once the phone is signed in and the screens exist.
  const router = useRouter();
  useEffect(() => {
    if (!fonts || status !== "in") return;
    return listenForTaps(({ store, run }) => router.push(run ? { pathname: "/flow", params: { shop: store, run } } : "/flows"));
  }, [fonts, status, router]);
  // What may ring changed, here or from an assistant: the phone gets its sounds ready and tells the server what it can play.
  const rings = JSON.stringify([settings.alerts, settings.language]), last = useRef("");
  useEffect(() => { if (status !== "in" || last.current === rings) return; last.current = rings; const wait = setTimeout(() => void readySounds(settings), 1_200); return () => clearTimeout(wait); }, [status, rings]); // eslint-disable-line react-hooks/exhaustive-deps
  // A new JavaScript version published on the server is fetched at launch. It is applied at once only while the app is just opening:
  // never when an alert opened it (the run would be lost), nor once the person is working. It then starts with the next opening.
  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) return;
    const opened = Date.now(), alert = openedByAlert();
    void Updates.checkForUpdateAsync().then((found) => (found.isAvailable ? Updates.fetchUpdateAsync().then(() => (alert || openedByAlert() || Date.now() - opened > 8_000 ? undefined : Updates.reloadAsync())) : undefined)).catch(() => undefined);
  }, []);
  if (!fonts || status === "loading") return null;
  return (
    <>
      <StatusBar style={dark ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false, animation: motion === "off" ? "none" : "slide_from_right", contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Protected guard={status === "in"}>
          <Stack.Screen name="(tabs)" />
          {["settings/index", "settings/[group]", "history", "alerts", "notice", "order", "flow", "flow-plan", "idea", "listing", "files", "file"].map((name) => <Stack.Screen key={name} name={name} />)}
        </Stack.Protected>
        <Stack.Protected guard={status === "out"}>
          <Stack.Screen name="connect" />
        </Stack.Protected>
      </Stack>
      {status === "in" && <AssistantNote />}
    </>
  );
}

export default function RootLayout() {
  return (
    <PrefsProvider>
      <AuthProvider>
        <ShopsProvider>
          <Shell />
        </ShopsProvider>
      </AuthProvider>
    </PrefsProvider>
  );
}
