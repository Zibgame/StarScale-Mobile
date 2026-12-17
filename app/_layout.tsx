import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import "react-native-reanimated";
import { PrefsProvider, usePrefs } from "@/lib/prefs";

export { ErrorBoundary } from "expo-router";
export const unstable_settings = { anchor: "(tabs)" };

function Shell() {
  const { dark } = usePrefs();
  return (
    <>
      <StatusBar style={dark ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false }}><Stack.Screen name="(tabs)" /></Stack>
    </>
  );
}

export default function RootLayout() {
  return <PrefsProvider><Shell /></PrefsProvider>;
}
