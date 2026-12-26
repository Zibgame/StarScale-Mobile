import { Text, View } from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";
import { Icon } from "@/components/icons";
import { Tap } from "@/components/ui";
import { font, usePrefs } from "@/lib/prefs";

/** A list in its order: up, down, away. What is left out waits below. */
export function Order({ chosen, all, name, most, fixed, onChange }: { chosen: string[]; all: readonly string[]; name: (item: string) => string; most: number; /** Cannot be taken away. */ fixed?: string; onChange: (next: string[]) => void }) {
  const { t, colors, buzz, motion } = usePrefs();
  const rest = all.filter((item) => !chosen.includes(item)), full = chosen.length >= most;
  const swap = (at: number, to: number) => { const next = [...chosen]; [next[at], next[to]] = [next[to]!, next[at]!]; buzz("tick"); onChange(next); };
  const square = (icon: "up" | "down" | "close", label: string, act: () => void, off = false) => <Tap label={label} disabled={off} onPress={act} style={{ width: 46, height: 54, alignItems: "center", justifyContent: "center" }}><View style={{ opacity: off ? 0.2 : 1 }}><Icon name={icon} color={colors.ink} size={20} /></View></Tap>;
  return (
    <View>
      {chosen.map((item, at) => (
        <Animated.View key={item} layout={motion === "off" ? undefined : LinearTransition.duration(180)} style={{ flexDirection: "row", alignItems: "center", minHeight: 56, borderWidth: 1, borderBottomWidth: at === chosen.length - 1 ? 1 : 0, borderColor: colors.rule, backgroundColor: colors.card, paddingLeft: 16 }}>
          <Text numberOfLines={1} style={{ flex: 1, color: colors.ink, fontFamily: font.bold, fontSize: 16 }}>{name(item)}</Text>
          {square("up", `${t("Move up")}: ${name(item)}`, () => swap(at, at - 1), at === 0)}
          {square("down", `${t("Move down")}: ${name(item)}`, () => swap(at, at + 1), at === chosen.length - 1)}
          {square("close", `${t("Remove")}: ${name(item)}`, () => { buzz("tick"); onChange(chosen.filter((one) => one !== item)); }, item === fixed)}
        </Animated.View>
      ))}
      {rest.length > 0 && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 14, opacity: full ? 0.45 : 1 }}>{rest.map((item) => <Tap key={item} disabled={full} label={`${t("Add")}: ${name(item)}`} onPress={() => { buzz("tick"); onChange([...chosen, item]); }} style={{ minHeight: 46, justifyContent: "center", paddingHorizontal: 14, borderWidth: 1, borderStyle: "dashed", borderColor: colors.muted }}><Text style={{ color: colors.ink, fontFamily: font.medium, fontSize: 15 }}>+ {name(item)}</Text></Tap>)}</View>}
    </View>
  );
}
