import { useRouter } from "expo-router";
import { useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { font, usePrefs } from "@/lib/prefs";
import { useShops } from "@/lib/shops";

export function Symbol({ size = 28 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="20 36 368 368">
      <Defs>
        <LinearGradient id="g" gradientUnits="userSpaceOnUse" x1="87" y1="351" x2="320" y2="84">
          <Stop offset="0" stopColor="#142CB3" /><Stop offset="0.44" stopColor="#2047FD" /><Stop offset="0.72" stopColor="#3064FF" /><Stop offset="1" stopColor="#71B9FF" />
        </LinearGradient>
      </Defs>
      <Path fill="url(#g)" d="M348 55 L213 171 C205 178 194 179 183 174 L100 124 L154 208 C160 218 160 229 153 240 L60 384 L194 274 C205 265 216 264 229 271 L318 324 L257 234 C250 225 250 215 256 205 Z" />
    </Svg>
  );
}

export function Title({ children, accent }: { children: string; accent?: string }) {
  const { colors } = usePrefs();
  return (
    <Text style={{ color: colors.ink, fontFamily: font.bold, fontSize: 34, letterSpacing: -1.2, lineHeight: 38 }}>
      {children}
      {accent ? <Text style={{ fontFamily: font.serif, color: colors.blue, fontSize: 38 }}> {accent}</Text> : null}
    </Text>
  );
}

export function Label({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  const { colors } = usePrefs();
  return <Text style={[{ color: colors.muted, fontFamily: font.medium, fontSize: 11, letterSpacing: 1.6, textTransform: "uppercase" }, style]}>{children}</Text>;
}

export function Body({ children, style, muted }: { children: ReactNode; style?: StyleProp<TextStyle>; muted?: boolean }) {
  const { colors } = usePrefs();
  return <Text style={[{ color: muted ? colors.muted : colors.ink, fontFamily: font.regular, fontSize: 15, lineHeight: 21 }, style]}>{children}</Text>;
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = usePrefs();
  return <View style={[{ backgroundColor: colors.card, borderColor: colors.rule, borderWidth: StyleSheet.hairlineWidth * 2, padding: 18, gap: 8 }, style]}>{children}</View>;
}

/** A rectangular button, one main per screen. `once` ignores a second tap while the first is still running (no double submit). */
export function Button({ label, onPress, kind = "primary", disabled, busy }: { label: string; onPress: () => void | Promise<unknown>; kind?: "primary" | "quiet" | "danger"; disabled?: boolean; busy?: boolean }) {
  const { colors } = usePrefs();
  const [running, setRunning] = useState(false);
  const lock = useRef(false);
  const off = disabled || busy || running;
  const bg = kind === "primary" ? colors.blue : kind === "danger" ? colors.danger : "transparent";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: off, busy: busy || running }}
      disabled={off}
      onPress={async () => {
        if (lock.current) return;
        lock.current = true;
        setRunning(true);
        try { await onPress(); } finally { lock.current = false; setRunning(false); }
      }}
      style={({ pressed }) => ({ minHeight: 52, alignItems: "center", justifyContent: "center", paddingHorizontal: 18, backgroundColor: bg, borderWidth: kind === "quiet" ? 1 : 0, borderColor: colors.rule, opacity: off ? 0.5 : pressed ? 0.85 : 1 })}
    >
      {busy || running ? <ActivityIndicator color={kind === "quiet" ? colors.ink : "#fff"} /> : <Text style={{ color: kind === "quiet" ? colors.ink : "#fff", fontFamily: font.bold, fontSize: 16, textAlign: "center" }}>{label}</Text>}
    </Pressable>
  );
}

export function Choice({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const { colors } = usePrefs();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={{ minHeight: 44, paddingHorizontal: 14, justifyContent: "center", borderWidth: 1, borderColor: on ? colors.blue : colors.rule, backgroundColor: on ? colors.blue : "transparent" }}>
      <Text style={{ color: on ? "#fff" : colors.ink, fontFamily: font.medium, fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

export function Row({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{children}</View>;
}

/** The top bar every main screen shares: the active shop (tap to switch) and the bell. */
export function TopBar() {
  const { colors, t } = usePrefs();
  const { shops, shop, setShop, templates } = useShops();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  return (
    <SafeAreaView edges={["top"]} style={{ backgroundColor: colors.bg }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 20, paddingVertical: 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t("Menu")} onPress={() => setMenu(true)} hitSlop={8}><Symbol size={30} /></Pressable>
        <Pressable accessibilityRole="button" onPress={() => shops.length > 1 && setOpen(true)} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderColor: colors.rule, backgroundColor: colors.card, paddingHorizontal: 12, minHeight: 44 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: shop?.connected ? colors.ok : colors.muted }} />
          <Text numberOfLines={1} style={{ flex: 1, color: colors.ink, fontFamily: font.bold, fontSize: 15 }}>{shop?.name ?? "…"}</Text>
          {shops.length > 1 && <Text style={{ color: colors.muted }}>⌄</Text>}
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={t("Notification history")} onPress={() => router.push("/history")} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.rule, backgroundColor: colors.card }}>
          <Svg width={20} height={20} viewBox="0 0 24 24"><Path d="M12 3a6 6 0 0 0-6 6v4l-2 3h16l-2-3V9a6 6 0 0 0-6-6zm-2 15a2 2 0 0 0 4 0" fill="none" stroke={colors.ink} strokeWidth={1.8} strokeLinejoin="round" /></Svg>
        </Pressable>
      </View>
      <Modal visible={menu} transparent animationType="fade" onRequestClose={() => setMenu(false)}>
        <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,.55)" }} onPress={() => setMenu(false)}>
          <View style={{ backgroundColor: colors.card, paddingTop: 70, paddingHorizontal: 20, paddingBottom: 20, gap: 2, width: "78%", height: "100%" }}>
            <Symbol size={40} />
            <Label style={{ marginTop: 14, marginBottom: 6 }}>{t("Menu")}</Label>
            {([["/", t("Today")], ["/tools", t("Tools")], ["/ideas", t("Product ideas")], ["/flows", "StarFlow"], ...(templates ? [["/create", t("Create a listing")], ["/library", t("Your listings")]] as const : []), ["/tool/sheets", t("Sheet Sync")], ["/tool/ai", t("Listing photos")], ["/tool/cleandrop", t("CleanDrop")], ["/alerts", t("Alerts and sounds")], ["/settings", t("Settings")]] as const).map(([href, label]) => (
              <Pressable key={href} accessibilityRole="button" onPress={() => { setMenu(false); router.push(href as never); }} style={{ minHeight: 52, justifyContent: "center", borderTopWidth: 1, borderColor: colors.rule }}>
                <Text style={{ color: colors.ink, fontFamily: font.bold, fontSize: 18 }}>{label}</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,.55)", justifyContent: "flex-end" }} onPress={() => setOpen(false)}>
          <View style={{ backgroundColor: colors.card, padding: 20, gap: 8, paddingBottom: 40 }}>
            <Label>{t("Shop")}</Label>
            {shops.map((item) => (
              <Pressable key={item.id} accessibilityRole="button" onPress={() => { setShop(item.id); setOpen(false); }} style={{ minHeight: 52, justifyContent: "center", borderTopWidth: 1, borderColor: colors.rule, flexDirection: "row", alignItems: "center", gap: 10 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: item.connected ? colors.ok : colors.muted }} />
                <Text style={{ color: colors.ink, fontFamily: item.id === shop?.id ? font.bold : font.regular, fontSize: 17 }}>{item.name}</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

/** A confirmation that states exactly what will happen; the confirm button runs once. */
export function Confirm({ visible, title, text, action, onConfirm, onCancel, danger }: { visible: boolean; title: string; text: string; action: string; onConfirm: () => Promise<unknown> | void; onCancel: () => void; danger?: boolean }) {
  const { colors, t } = usePrefs();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,.6)", justifyContent: "center", padding: 24 }}>
        <View style={{ backgroundColor: colors.card, padding: 22, gap: 14, borderWidth: 1, borderColor: colors.rule }}>
          <Text style={{ color: colors.ink, fontFamily: font.bold, fontSize: 22, letterSpacing: -0.6 }}>{title}</Text>
          <Body muted>{text}</Body>
          <Button label={action} kind={danger ? "danger" : "primary"} onPress={onConfirm} />
          <Button label={t("Cancel")} kind="quiet" onPress={onCancel} />
        </View>
      </View>
    </Modal>
  );
}

export function Page({ children, refresh, refreshing, standalone, footer }: { /** Stays at the bottom while the page scrolls. */ footer?: ReactNode; children: ReactNode; refresh?: () => void; refreshing?: boolean; standalone?: boolean }) {
  const { colors } = usePrefs();
  const insets = useSafeAreaInsets();
  const [pulling, setPulling] = useState(false);
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
    {standalone && <TopBar />}
    <ScrollView keyboardShouldPersistTaps="handled" style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: 20, paddingTop: 20, paddingBottom: 60 + (standalone && !footer ? insets.bottom : 0), gap: 14 }} refreshControl={refresh ? <RefreshControl tintColor={colors.blue} refreshing={refreshing ?? pulling} onRefresh={() => { setPulling(true); refresh(); setTimeout(() => setPulling(false), 800); }} /> : undefined}>
      {children}
    </ScrollView>
    {footer ? <View style={{ gap: 10, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12 + insets.bottom, backgroundColor: colors.card, borderTopWidth: 1, borderColor: colors.rule }}>{footer}</View> : null}
    </View>
  );
}

export function Failure({ error, retry }: { error: { status: number; message: string }; retry: () => void }) {
  const { colors, t } = usePrefs();
  return (
    <Card>
      <Text style={{ color: colors.danger, fontFamily: font.bold }}>{error.status === 0 ? t("No connection.") : error.message}</Text>
      <Button label={t("Try again")} kind="quiet" onPress={retry} />
    </Card>
  );
}
