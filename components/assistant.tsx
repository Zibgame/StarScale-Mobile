import { Text, View } from "react-native";
import Animated, { FadeInUp, FadeOutUp } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Tap } from "@/components/ui";
import { font, usePrefs } from "@/lib/prefs";
import { settingWords } from "@/lib/settings-words";

/** An assistant (ChatGPT, Claude) changed how the app looks or rings: said once, with one touch to take it back. */
export function AssistantNote() {
  const { fresh, undo, seen, t, motion } = usePrefs();
  const insets = useSafeAreaInsets();
  if (!fresh) return null;
  return (
    <Animated.View entering={motion === "off" ? undefined : FadeInUp.duration(260)} exiting={motion === "off" ? undefined : FadeOutUp.duration(180)} accessibilityLiveRegion="polite" style={{ position: "absolute", top: insets.top + 8, left: 12, right: 12, backgroundColor: "#111318", borderWidth: 1, borderColor: "#3A5CFF", padding: 16, gap: 6 }}>
      <Text style={{ color: "#F3F1EB", fontFamily: font.bold, fontSize: 17 }}>{t("Your assistant changed the app")}</Text>
      <Text numberOfLines={3} style={{ color: "#C9CCD6", fontFamily: font.regular, fontSize: 15, lineHeight: 21 }}>{Object.entries(fresh.after).map(([path, value]) => settingWords(path, value, t)).join(" · ")}</Text>
      <View style={{ flexDirection: "row", gap: 10, marginTop: 6 }}>
        {([[t("Undo"), () => void undo(fresh.id), true], [t("Keep"), seen, false]] as const).map(([label, act, main]) => (
          <Tap key={label} onPress={act} style={{ flex: 1, minHeight: 46, alignItems: "center", justifyContent: "center", backgroundColor: main ? "#F3F1EB" : "transparent", borderWidth: 1, borderColor: "#F3F1EB" }}><Text style={{ color: main ? "#111318" : "#F3F1EB", fontFamily: font.bold, fontSize: 15 }}>{label}</Text></Tap>
        ))}
      </View>
    </Animated.View>
  );
}
