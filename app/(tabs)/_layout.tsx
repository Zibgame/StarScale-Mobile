import { Tabs } from "expo-router";
import { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { demoAlerts, demoShops } from "@/lib/demo";
import { money } from "@/lib/i18n";
import { usePrefs } from "@/lib/prefs";
import { ShopContext } from "@/lib/shop";

export default function TabLayout() {
  const { colors, t, locale } = usePrefs();
  const [shop, setShop] = useState(demoShops[0]!.id);
  const [bell, setBell] = useState(false);
  const active = demoShops.find((item) => item.id === shop)!;
  return (
    <ShopContext value={{ shop: active, setShop: (id) => setShop(id) }}>
      <SafeAreaView edges={["top"]} style={{ backgroundColor: colors.bg }}>
        <View style={styles.bar}>
          <Pressable accessibilityRole="button" onPress={() => setShop(demoShops[(demoShops.findIndex((item) => item.id === shop) + 1) % demoShops.length]!.id)} style={[styles.shop, { borderColor: colors.rule, backgroundColor: colors.card }]}>
            <View style={[styles.dot, { backgroundColor: active.connected ? colors.ok : colors.muted }]} />
            <Text style={{ color: colors.ink, fontWeight: "700" }} numberOfLines={1}>{active.name}</Text>
            <Text style={{ color: colors.muted }}>⌄</Text>
          </Pressable>
          <Pressable accessibilityLabel={t("Notification history")} onPress={() => setBell(true)} style={[styles.bell, { borderColor: colors.rule, backgroundColor: colors.card }]}>
            <Text style={{ color: colors.ink, fontSize: 18 }}>🔔</Text>
          </Pressable>
        </View>
      </SafeAreaView>
      {/* The key makes a new shop start from a clean screen: nothing of the previous one stays. */}
      <Tabs key={shop} screenOptions={{ headerShown: false, tabBarActiveTintColor: colors.blue, tabBarInactiveTintColor: colors.muted, tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.rule } }}>
        <Tabs.Screen name="index" options={{ title: t("Today"), tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 20 }}>●</Text> }} />
        <Tabs.Screen name="tools" options={{ title: t("Tools"), tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 20 }}>▦</Text> }} />
        <Tabs.Screen name="settings" options={{ title: t("Settings"), tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 20 }}>⚙</Text> }} />
      </Tabs>
      <Modal visible={bell} transparent animationType="slide" onRequestClose={() => setBell(false)}>
        <Pressable style={styles.backdrop} onPress={() => setBell(false)}>
          <View style={[styles.sheet, { backgroundColor: colors.card }]}>
            <Text style={[styles.sheetTitle, { color: colors.ink }]}>{t("Notification history")}</Text>
            {demoAlerts.map((alert) => (
              <View key={alert.id} style={[styles.row, { borderColor: colors.rule }]}>
                <Text style={{ color: colors.ink, fontWeight: "700" }}>
                  {alert.kind === "sale" ? `${t("New sale")} · ${money(locale, alert.amount ?? 0, "EUR")}` : t("{count} tracking numbers ready to send", { count: alert.count ?? 0 })}
                </Text>
                <Text style={{ color: colors.muted }}>{alert.at}</Text>
              </View>
            ))}
            <Text style={{ color: colors.muted, marginTop: 8 }}>{t("Demo data: not your shop yet.")}</Text>
          </View>
        </Pressable>
      </Modal>
    </ShopContext>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 20, paddingVertical: 8 },
  shop: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, paddingHorizontal: 12, minHeight: 44 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  bell: { width: 44, height: 44, alignItems: "center", justifyContent: "center", borderWidth: 1 },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,.5)", justifyContent: "flex-end" },
  sheet: { padding: 22, gap: 12, paddingBottom: 40 },
  sheetTitle: { fontSize: 22, fontWeight: "700" },
  row: { borderTopWidth: 1, paddingTop: 12, gap: 2 },
});
