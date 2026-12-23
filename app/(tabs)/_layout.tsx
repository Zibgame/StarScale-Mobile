import AsyncStorage from "@react-native-async-storage/async-storage";
import { Tabs, usePathname, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Keyboard, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon } from "@/components/icons";
import { Tap, TopBar } from "@/components/ui";
import { openedByAlert } from "@/lib/alerts";
import { pathOf, places, type Place } from "@/lib/places";
import { font, usePrefs } from "@/lib/prefs";

const RESUME = 30 * 60_000, ONE = /^\/(order|flow|flow-plan|idea|listing|file)$/;

/** The tabs the person chose, then "More" with everything else. A mark slides under the open one. */
function Bar() {
  const { colors, t, settings, open, buzz, motion } = usePrefs();
  const insets = useSafeAreaInsets(), router = useRouter(), path = usePathname();
  const [width, setWidth] = useState(0), [typing, setTyping] = useState(false);
  const tabs = (settings.tabs as Place[]).filter((tab) => open.includes(tab)), at = tabs.findIndex((tab) => pathOf(tab) === path), index = at < 0 ? tabs.length : at, slot = width / (tabs.length + 1);
  const x = useSharedValue(0);
  useEffect(() => { x.value = motion === "off" ? index * slot : withSpring(index * slot, { damping: 22, stiffness: 240, mass: 0.7 }); }, [index, slot, motion, x]);
  const mark = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  useEffect(() => { const up = Keyboard.addListener("keyboardDidShow", () => setTyping(true)), down = Keyboard.addListener("keyboardDidHide", () => setTyping(false)); return () => { up.remove(); down.remove(); }; }, []);
  // Leaving the room to what is being typed.
  if (typing) return null;
  const one = (key: string, name: string, icon: Parameters<typeof Icon>[0]["name"], on: boolean, go: () => void) => (
    <Tap key={key} role="tab" label={name} state={{ selected: on }} onPress={() => { buzz("tick"); go(); }} style={{ flex: 1, height: 62, alignItems: "center", justifyContent: "center", gap: 4 }}>
      <Icon name={icon} color={on ? colors.blue : colors.muted} size={25} />
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: on ? colors.blue : colors.muted, fontFamily: on ? font.bold : font.medium, fontSize: 11.5, letterSpacing: -0.2, paddingHorizontal: 4 }}>{name}</Text>
    </Tap>
  );
  return (
    <View onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)} style={{ flexDirection: "row", backgroundColor: colors.card, borderTopWidth: 1, borderColor: colors.rule, paddingBottom: insets.bottom }}>
      {width > 0 && <Animated.View style={[{ position: "absolute", top: -1, left: 0, width: slot, alignItems: "center" }, mark]}><View style={{ width: 34, height: 3, backgroundColor: colors.blue }} /></Animated.View>}
      {tabs.map((tab, place) => one(tab, t(places[tab].name), places[tab].icon, place === at, () => router.navigate(pathOf(tab))))}
      {one("more", t("More"), "more", at < 0, () => router.navigate("/more"))}
    </View>
  );
}

let resumed = false;
export default function TabLayout() {
  const { t } = usePrefs();
  const router = useRouter(), path = usePathname(), ready = useRef(resumed);
  // Back within half an hour: the app opens where it was left, unless an alert opened it.
  useEffect(() => {
    if (resumed) return;
    resumed = true;
    void AsyncStorage.getItem("last-place").then((raw) => {
      const last = raw ? (JSON.parse(raw) as { path: string; at: number }) : null;
      if (last && last.path !== "/" && !ONE.test(last.path) && Date.now() - last.at < RESUME && !openedByAlert()) router.navigate(last.path as "/");
      ready.current = true;
    });
  }, [router]);
  useEffect(() => {
    if (!ready.current) return;
    // A page of one order, flow or listing needs to know which one: the tab it came from is kept instead.
    if (ONE.test(path)) return;
    const note = () => void AsyncStorage.setItem("last-place", JSON.stringify({ path, at: Date.now() }));
    note();
    const every = setInterval(note, 60_000);
    return () => clearInterval(every);
  }, [path]);
  return (
    <>
      <TopBar />
      <Tabs backBehavior="history" tabBar={() => <Bar />} screenOptions={{ headerShown: false, freezeOnBlur: true }}>
        {Object.values(places).map((place) => <Tabs.Screen key={place.file} name={place.file} options={{ title: t(place.name) }} />)}
        <Tabs.Screen name="more" options={{ title: t("More") }} />
      </Tabs>
    </>
  );
}
