import { useRouter } from "expo-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { KeyboardAvoidingView, ActivityIndicator, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import Animated, { cancelAnimation, FadeIn, FadeInDown, SlideInDown, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { Icon, type IconName } from "@/components/icons";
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
    <Text accessibilityRole="header" style={{ color: colors.ink, fontFamily: font.bold, fontSize: 34, letterSpacing: -1.2, lineHeight: 40 }}>
      {children}
      {accent ? <Text style={{ fontFamily: font.serif, color: colors.blue, fontSize: 38 }}> {accent}</Text> : null}
    </Text>
  );
}
/** The title of a part of a screen. */
export function Head({ children, side, onSide }: { children: string; side?: string; onSide?: () => void }) {
  const { colors, gap } = usePrefs();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginTop: gap(12), minHeight: 32 }}>
      <Text accessibilityRole="header" style={{ flex: 1, color: colors.ink, fontFamily: font.bold, fontSize: 20, letterSpacing: -0.5 }}>{children}</Text>
      {side ? <Pressable accessibilityRole="button" onPress={onSide} hitSlop={12}><Text style={{ color: colors.blue, fontFamily: font.bold, fontSize: 15 }}>{side}</Text></Pressable> : null}
    </View>
  );
}
export function Label({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  const { colors } = usePrefs();
  return <Text style={[{ color: colors.muted, fontFamily: font.medium, fontSize: 13 }, style]}>{children}</Text>;
}
export function Body({ children, style, muted }: { children: ReactNode; style?: StyleProp<TextStyle>; muted?: boolean }) {
  const { colors } = usePrefs();
  return <Text style={[{ color: muted ? colors.muted : colors.ink, fontFamily: font.regular, fontSize: 15, lineHeight: 21 }, style]}>{children}</Text>;
}
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors, gap } = usePrefs();
  return <View style={[{ backgroundColor: colors.card, borderColor: colors.rule, borderWidth: StyleSheet.hairlineWidth * 2, padding: gap(18), gap: gap(10) }, style]}>{children}</View>;
}

const Touch = Animated.createAnimatedComponent(Pressable);
/** Sinks a little under the finger. */
export function Tap({ children, onPress, style, label, role = "button", state, disabled, sink = 0.97 }: { children: ReactNode; onPress?: () => void; style?: StyleProp<ViewStyle>; label?: string; role?: "button" | "checkbox" | "radio" | "tab"; state?: { selected?: boolean; checked?: boolean; disabled?: boolean; busy?: boolean }; disabled?: boolean; sink?: number }) {
  const { motion } = usePrefs();
  const down = useSharedValue(0), moves = motion !== "off";
  const pressed = useAnimatedStyle(() => ({ transform: [{ scale: moves ? 1 - down.value * (1 - sink) : 1 }], opacity: 1 - down.value * 0.18 }));
  return <Touch accessibilityRole={role} accessibilityLabel={label} accessibilityState={{ ...state, disabled }} disabled={disabled} onPress={onPress} onPressIn={() => { down.value = withTiming(1, { duration: 90 }); }} onPressOut={() => { down.value = withTiming(0, { duration: 180 }); }} style={[style, pressed]}>{children}</Touch>;
}

/** A rectangular button, one main per screen. A second tap while the first is still running is ignored (no double submit). */
export function Button({ label, onPress, kind = "primary", disabled, busy }: { label: string; onPress: () => void | Promise<unknown>; kind?: "primary" | "quiet" | "danger"; disabled?: boolean; busy?: boolean }) {
  const { colors, buzz } = usePrefs();
  const [running, setRunning] = useState(false);
  const lock = useRef(false), off = disabled || busy || running;
  const ink = kind === "quiet" ? colors.ink : kind === "danger" ? "#FFFFFF" : colors.onBlue;
  return (
    <Tap disabled={off} state={{ busy: busy || running }} onPress={async () => {
      if (lock.current) return;
      lock.current = true; setRunning(true); buzz();
      try { await onPress(); } finally { lock.current = false; setRunning(false); }
    }} style={{ minHeight: 54, alignItems: "center", justifyContent: "center", paddingHorizontal: 18, backgroundColor: kind === "primary" ? colors.blue : kind === "danger" ? "#B3261E" : "transparent", borderWidth: kind === "quiet" ? 1 : 0, borderColor: colors.rule }}>
      <View style={{ opacity: off && !running && !busy ? 0.5 : 1 }}>{busy || running ? <ActivityIndicator color={ink} /> : <Text style={{ color: ink, fontFamily: font.bold, fontSize: 16, textAlign: "center" }}>{label}</Text>}</View>
    </Tap>
  );
}

export function Choice({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const { colors, buzz } = usePrefs();
  return (
    <Tap state={{ selected: on }} onPress={() => { buzz("tick"); onPress(); }} style={{ minHeight: 44, paddingHorizontal: 14, justifyContent: "center", borderWidth: 1, borderColor: on ? colors.blue : colors.rule, backgroundColor: on ? colors.blue : "transparent" }}>
      <Text style={{ color: on ? colors.onBlue : colors.ink, fontFamily: font.medium, fontSize: 15 }}>{label}</Text>
    </Tap>
  );
}
export function Row({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{children}</View>;
}
/** Chips on one line that runs past the margins of the page. */
export function Strip({ children, gap = 8 }: { children: ReactNode; gap?: number }) {
  return <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20, flexGrow: 0 }} contentContainerStyle={{ gap, paddingHorizontal: 20 }}>{children}</ScrollView>;
}

/** One line of a list: what it is, its value, and where it leads. */
export function Line({ title, text, value, tone, icon, onPress, right, first }: { title: string; text?: string | null; value?: string; tone?: string; icon?: IconName; onPress?: () => void; right?: ReactNode; first?: boolean }) {
  const { colors, gap } = usePrefs();
  const inside = (
    <>
      {icon ? <Icon name={icon} color={colors.blue} size={24} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Text numberOfLines={2} style={{ color: colors.ink, fontFamily: font.bold, fontSize: 16, lineHeight: 21 }}>{title}</Text>
        {text ? <Text numberOfLines={2} style={{ color: colors.muted, fontFamily: font.regular, fontSize: 14, lineHeight: 19 }}>{text}</Text> : null}
      </View>
      {value ? <Text style={{ maxWidth: "46%", textAlign: "right", color: tone ?? colors.muted, fontFamily: tone ? font.bold : font.medium, fontSize: 15, fontVariant: ["tabular-nums"] }}>{value}</Text> : null}
      {right}
      {onPress && !right ? <Icon name="next" color={colors.muted} size={18} /> : null}
    </>
  );
  const style: ViewStyle = { flexDirection: "row", alignItems: "center", gap: 14, minHeight: gap(64), paddingVertical: gap(10), borderTopWidth: first ? 0 : StyleSheet.hairlineWidth * 2, borderColor: colors.rule };
  return onPress ? <Tap onPress={onPress} sink={0.985} style={style}>{inside}</Tap> : <View style={style}>{inside}</View>;
}
export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  const { colors, buzz } = usePrefs();
  return <Switch accessibilityLabel={label} value={value} onValueChange={(next) => { buzz("tick"); onChange(next); }} trackColor={{ false: colors.rule, true: colors.blue }} thumbColor={value ? colors.onBlue : colors.muted} ios_backgroundColor={colors.rule} style={{ minHeight: 44 }} />;
}

/** A panel that comes from the bottom, under the thumb. */
export function Sheet({ visible, title, children, onClose }: { visible: boolean; title: string; children: ReactNode; onClose: () => void }) {
  const { colors, t, motion } = usePrefs();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent statusBarTranslucent navigationBarTranslucent animationType={motion === "off" ? "none" : "fade"} onRequestClose={onClose}>
      {/* The panel rises above the keyboard: what is written stays in sight. */}
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(4,7,20,.62)" }}>
        <Pressable accessibilityLabel={t("Close")} onPress={onClose} style={StyleSheet.absoluteFill} />
        <Animated.View entering={motion === "off" ? undefined : SlideInDown.duration(260)} accessibilityViewIsModal style={{ maxHeight: "86%", backgroundColor: colors.card, borderTopWidth: 3, borderColor: colors.blue, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 20 + insets.bottom, gap: 14 }}>
          <Text accessibilityRole="header" style={{ color: colors.ink, fontFamily: font.bold, fontSize: 24, lineHeight: 29, letterSpacing: -0.7 }}>{title}</Text>
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
/** A confirmation that states exactly what will happen; the confirm button runs once. */
export function Confirm({ visible, title, text, action, onConfirm, onCancel, danger }: { visible: boolean; title: string; text: string; action: string; onConfirm: () => Promise<unknown> | void; onCancel: () => void; danger?: boolean }) {
  const { t } = usePrefs();
  return (
    <Sheet visible={visible} title={title} onClose={onCancel}>
      <Body muted>{text}</Body>
      <Button label={action} kind={danger ? "danger" : "primary"} onPress={onConfirm} />
      <Button label={t("Cancel")} kind="quiet" onPress={onCancel} />
    </Sheet>
  );
}

function Square({ icon, label, onPress, dot }: { icon: IconName; label: string; onPress: () => void; dot?: boolean }) {
  const { colors } = usePrefs();
  return (
    <Tap label={label} onPress={onPress} style={{ width: 46, height: 46, alignItems: "center", justifyContent: "center" }}>
      <Icon name={icon} color={colors.ink} size={24} />
      {dot ? <View style={{ position: "absolute", top: 9, right: 9, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.blue }} /> : null}
    </Tap>
  );
}
/** The bar of the main screens: the active shop (touch to change it) and the bell. */
export function TopBar() {
  const { colors, t, buzz } = usePrefs();
  const { shops, shop, setShop } = useShops();
  const router = useRouter();
  const [open, setOpen] = useState(false), several = shops.length > 1;
  return (
    <SafeAreaView edges={["top"]} style={{ backgroundColor: colors.bg }}>
      <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: 20, paddingRight: 10, height: 58 }}>
        <Tap label={`${t("Shop")}: ${shop?.name ?? ""}`} disabled={!several} onPress={() => setOpen(true)} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 10, minHeight: 46 }}>
          <Symbol size={30} />
          <Text numberOfLines={1} style={{ flexShrink: 1, color: colors.ink, fontFamily: font.bold, fontSize: 19, letterSpacing: -0.5 }}>{shop?.name ?? "StarScale"}</Text>
          {several && <Icon name="down" color={colors.muted} size={18} />}
        </Tap>
        <Square icon="bell" label={t("Notification history")} onPress={() => router.push("/history")} />
      </View>
      <Sheet visible={open} title={t("Shop")} onClose={() => setOpen(false)}>
        <ScrollView style={{ flexGrow: 0 }}>
          {shops.map((item, index) => <Line key={item.id} first={!index} title={item.name} text={item.connected ? null : t("Not connected to Etsy")} onPress={() => { buzz("tick"); setShop(item.id); setOpen(false); }} right={item.id === shop?.id ? <Icon name="check" color={colors.blue} size={24} /> : <View />} />)}
        </ScrollView>
      </Sheet>
    </SafeAreaView>
  );
}
/** The bar of a page opened from another one: back, and which shop it is about. */
export function BackBar({ title, side }: { title?: string; side?: ReactNode }) {
  const { colors, t } = usePrefs();
  const router = useRouter();
  return (
    <SafeAreaView edges={["top"]} style={{ backgroundColor: colors.bg }}>
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 8, height: 58 }}>
        <Square icon="back" label={t("Back")} onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
        <Text numberOfLines={1} style={{ flex: 1, color: colors.muted, fontFamily: font.medium, fontSize: 15, paddingHorizontal: 6 }}>{title ?? ""}</Text>
        {side}
      </View>
    </SafeAreaView>
  );
}

/** A page that scrolls. `standalone`: it was opened from another one and shows how to go back; `about` is then written beside the arrow. */
export function Page({ children, refresh, standalone, about, footer, onAway, flush }: { /** Stays at the bottom while the page scrolls. */ footer?: ReactNode; children: ReactNode; refresh?: () => unknown; standalone?: boolean; about?: string; /** Tells when the top of the page is no longer seen. */ onAway?: (away: boolean) => void; /** The first block touches the edges. */ flush?: boolean }) {
  const { colors, gap, motion } = usePrefs();
  const insets = useSafeAreaInsets();
  const [pulling, setPulling] = useState(false), away = useRef(false);
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {standalone && <BackBar title={about} />}
      <ScrollView keyboardShouldPersistTaps="handled" scrollEventThrottle={100} onScroll={onAway ? ({ nativeEvent }) => { const now = nativeEvent.contentOffset.y > 420; if (now !== away.current) { away.current = now; onAway(now); } } : undefined}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: flush ? 0 : gap(12), paddingBottom: 40 + (standalone && !footer ? insets.bottom : 0) }}
        refreshControl={refresh ? <RefreshControl colors={[colors.blue]} progressBackgroundColor={colors.card} tintColor={colors.blue} refreshing={pulling} onRefresh={async () => { setPulling(true); try { await refresh(); } finally { setPulling(false); } }} /> : undefined}>
        <Animated.View entering={motion === "off" ? undefined : FadeInDown.duration(260)} style={{ gap: gap(14) }}>{children}</Animated.View>
      </ScrollView>
      {footer ? <View style={{ gap: 10, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12 + (standalone ? insets.bottom : 0), backgroundColor: colors.card, borderTopWidth: 1, borderColor: colors.rule }}>{footer}</View> : null}
    </View>
  );
}

export function Failure({ error, retry }: { error: { status: number; message: string }; retry: () => void }) {
  const { colors, t } = usePrefs();
  return (
    <Card style={{ borderColor: colors.danger }}>
      <Text accessibilityRole="alert" style={{ color: colors.danger, fontFamily: font.bold, fontSize: 16, lineHeight: 22 }}>{error.status === 0 ? t("No connection.") : error.message}</Text>
      <Button label={t("Try again")} kind="quiet" onPress={retry} />
    </Card>
  );
}
/** Nothing here yet, and what to do about it. */
export function Empty({ text, action, onPress }: { text: string; action?: string; onPress?: () => void }) {
  const { gap } = usePrefs();
  return <Animated.View entering={FadeIn} style={{ paddingVertical: gap(28), gap: 18 }}><Body muted style={{ fontSize: 17, lineHeight: 24 }}>{text}</Body>{action && onPress ? <Button label={action} onPress={onPress} /> : null}</Animated.View>;
}
/** The place of what is on its way. */
export function Bones({ rows = 4, height = 64 }: { rows?: number; height?: number }) {
  const { colors, motion, t } = usePrefs();
  const glow = useSharedValue(0.45);
  useEffect(() => { if (motion !== "off") glow.value = withRepeat(withTiming(1, { duration: 700 }), -1, true); return () => cancelAnimation(glow); }, [motion, glow]);
  const style = useAnimatedStyle(() => ({ opacity: glow.value }));
  return <Animated.View accessible accessibilityLabel={t("Loading…")} style={[{ gap: 10 }, style]}>{Array.from({ length: rows }, (_, index) => <View key={index} style={{ height, backgroundColor: colors.rule, opacity: 0.55, width: index % 3 === 2 ? "72%" : "100%" }} />)}</Animated.View>;
}
/** A field with its name above it. */
export function Problem({ error }: { error: { status: number; message: string } | null }) {
  const { colors, t } = usePrefs();
  return error ? <Text accessibilityRole="alert" style={{ color: colors.danger, fontFamily: font.medium, fontSize: 15, lineHeight: 21 }}>{error.status === 0 ? t("No connection.") : error.message}</Text> : null;
}
