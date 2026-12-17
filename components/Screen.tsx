import { type ReactNode } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { usePrefs } from "@/lib/prefs";

/** The header every tab shares: the active shop, and the bell for the notification history. */
export function Screen({ title, children }: { title: string; children: ReactNode }) {
  const { colors } = usePrefs();
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={styles.content}>
      <Text style={[styles.title, { color: colors.ink }]}>{title}</Text>
      {children}
    </ScrollView>
  );
}

export function Card({ children, accent }: { children: ReactNode; accent?: string }) {
  const { colors } = usePrefs();
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.rule }]}>
      {accent ? <View style={[styles.bar, { backgroundColor: accent }]} /> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 48, gap: 14 },
  title: { fontSize: 32, fontWeight: "700", letterSpacing: -1, marginTop: 4 },
  card: { borderWidth: 1, padding: 18, gap: 6, overflow: "hidden" },
  bar: { position: "absolute", left: 0, right: 0, top: 0, height: 3 },
});
