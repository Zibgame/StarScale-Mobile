import { Inter_400Regular, Inter_500Medium, Inter_700Bold } from "@expo-google-fonts/inter";
import { InstrumentSerif_400Regular_Italic } from "@expo-google-fonts/instrument-serif";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import * as Updates from "expo-updates";
import { useEffect } from "react";
import "react-native-reanimated";
import { createChannels, listenForAlerts } from "@/lib/alerts";
import { AuthProvider, useAuth } from "@/lib/auth";
import { PrefsProvider, usePrefs } from "@/lib/prefs";
import { ShopsProvider } from "@/lib/shops";

export { ErrorBoundary } from "expo-router";
void SplashScreen.preventAutoHideAsync();

function Shell() {
  const { dark } = usePrefs();
  const { status } = useAuth();
  const [fonts] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_700Bold, InstrumentSerif_400Regular_Italic });
  useEffect(() => { if (fonts && status !== "loading") void SplashScreen.hideAsync(); }, [fonts, status]);
  useEffect(() => { void createChannels(); return listenForAlerts(); }, []);
  // A new JavaScript version published on the server is fetched at launch and applied at once (a few seconds, only when there is one).
  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) return;
    void Updates.checkForUpdateAsync().then((found) => (found.isAvailable ? Updates.fetchUpdateAsync().then(() => Updates.reloadAsync()) : undefined)).catch(() => undefined);
  }, []);
  if (!fonts || status === "loading") return null;
  return (
    <>
      <StatusBar style={dark ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={status === "in"}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="history" options={{ presentation: "modal" }} />
          <Stack.Screen name="alerts" />
          <Stack.Screen name="tool/sheets" />
          <Stack.Screen name="tool/ai" />
          <Stack.Screen name="tool/cleandrop" />
        </Stack.Protected>
        <Stack.Protected guard={status === "out"}>
          <Stack.Screen name="connect" />
        </Stack.Protected>
      </Stack>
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
