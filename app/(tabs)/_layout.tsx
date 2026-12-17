import { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path, Rect } from "react-native-svg";
import { TopBar } from "@/components/ui";
import { font, usePrefs } from "@/lib/prefs";
import { useShops } from "@/lib/shops";

const icon = (name: "today" | "tools" | "settings") => ({ color }: { color: unknown }) => (
  <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={color as string} strokeWidth={1.8} strokeLinejoin="round">
    {name === "today" && <Path d="M3 18 9 11l4 4 8-9" />}
    {name === "tools" && <><Rect x="4" y="4" width="7" height="7" /><Rect x="13" y="4" width="7" height="7" /><Rect x="4" y="13" width="7" height="7" /><Rect x="13" y="13" width="7" height="7" /></>}
    {name === "settings" && <Path d="M4 7h10M18 7h2M4 17h2M10 17h10M14 5v4M6 15v4" />}
  </Svg>
);

export default function TabLayout() {
  const { colors, t } = usePrefs();
  const { shop } = useShops();
  const insets = useSafeAreaInsets();
  return (
    <>
      <TopBar />
      {/* The key gives a new shop a clean start: no screen keeps what the previous shop showed. */}
      <Tabs key={shop?.id ?? "none"} screenOptions={{ headerShown: false, tabBarActiveTintColor: colors.blue, tabBarInactiveTintColor: colors.muted, tabBarLabelStyle: { fontFamily: font.medium, fontSize: 11 }, tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.rule, height: 64 + insets.bottom, paddingTop: 6, paddingBottom: insets.bottom } }}>
        <Tabs.Screen name="index" options={{ title: t("Today"), tabBarIcon: icon("today") }} />
        <Tabs.Screen name="tools" options={{ title: t("Tools"), tabBarIcon: icon("tools") }} />
        <Tabs.Screen name="settings" options={{ title: t("Settings"), tabBarIcon: icon("settings") }} />
      </Tabs>
    </>
  );
}
