import Constants from "expo-constants";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Updates from "expo-updates";
import { useState } from "react";
import { Text, View } from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";
import { Fluid } from "@/components/Fluid";
import { Icon } from "@/components/icons";
import { Body, Button, Choice, Confirm, Head, Line, Page, Row, Tap, Title, Toggle } from "@/components/ui";
import { chime } from "@/lib/alerts";
import { api } from "@/lib/api";
import { appVersion, useAuth } from "@/lib/auth";
import { localeNames, locales } from "@/lib/i18n";
import { places, type Place } from "@/lib/places";
import { accents, font, usePrefs } from "@/lib/prefs";
import { ACCENTS, CARDS, MOST_TABS, MOTIONS, TABS, THEMES } from "@/lib/settings-rules";
import { accentNames, cardNames, settingWords } from "@/lib/settings-words";
import { useShops } from "@/lib/shops";
import { useData } from "@/lib/useData";

export default function Group() {
  const { group } = useLocalSearchParams<{ group: string }>();
  return group === "home" ? <Home /> : group === "feel" ? <Feel /> : group === "assistant" ? <Assistant /> : group === "phone" ? <Phone /> : <Look />;
}

function Look() {
  const { t, colors, settings, set, buzz } = usePrefs();
  return (
    <Page standalone about={t("Settings")}>
      <Title>{t("Look")}</Title>
      <Head>{t("Theme")}</Head>
      <Row>{THEMES.map((item) => <Choice key={item} label={t({ system: "System", light: "Light", dark: "Dark" }[item])} on={settings.theme === item} onPress={() => set({ theme: item })} />)}</Row>
      <Head>{t("Colour")}</Head>
      <View style={{ flexDirection: "row", gap: 10 }}>{ACCENTS.map((item) => {
        const on = settings.accent === item;
        return <Tap key={item} role="radio" state={{ checked: on }} label={t(accentNames[item])} onPress={() => { buzz("tick"); set({ accent: item }); }} style={{ flex: 1, gap: 8 }}><View style={{ height: 74, backgroundColor: accents[item].tone, borderWidth: on ? 3 : 1, borderColor: on ? colors.ink : colors.rule, alignItems: "center", justifyContent: "center" }}>{on && <Icon name="check" color={item === "sky" ? "#111318" : "#FFFFFF"} />}</View><Text numberOfLines={1} adjustsFontSizeToFit style={{ textAlign: "center", color: colors.ink, fontFamily: on ? font.bold : font.medium, fontSize: 14 }}>{t(accentNames[item])}</Text></Tap>;
      })}</View>
      <Head>{t("Spacing")}</Head>
      <Row><Choice label={t("Airy")} on={settings.density === "comfortable"} onPress={() => set({ density: "comfortable" })} /><Choice label={t("Compact")} on={settings.density === "compact"} onPress={() => set({ density: "compact" })} /></Row>
      <View><Line title={t("Hide amounts")} text={t("A touch on the figure shows them.")} right={<Toggle label={t("Hide amounts")} value={settings.hideAmounts} onChange={(on) => set({ hideAmounts: on })} />} /></View>
      <Head>{t("Language")}</Head>
      <Row>{locales.map((item) => <Choice key={item} label={localeNames[item]} on={settings.language === item} onPress={() => set({ language: item })} />)}</Row>
    </Page>
  );
}

/** A list in its order: up, down, away. What is left out waits below. */
function Order({ chosen, all, name, most, fixed, onChange }: { chosen: string[]; all: readonly string[]; name: (item: string) => string; most: number; /** Cannot be taken away. */ fixed?: string; onChange: (next: string[]) => void }) {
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
function Home() {
  const { t, settings, set, open } = usePrefs();
  const { shops } = useShops();
  const known = settings.startShop && shops.some((shop) => shop.id === settings.startShop);
  return (
    <Page standalone about={t("Settings")}>
      <Title>{t("Home and tabs")}</Title>
      <Head>{t("Tabs, {count} at most", { count: MOST_TABS })}</Head>
      <Order chosen={settings.tabs} all={TABS.filter((tab) => open.includes(tab))} most={MOST_TABS} fixed="today" name={(item) => t(places[item as Place].name)} onChange={(tabs) => set({ tabs })} />
      <Head>{t("Home cards")}</Head>
      <Order chosen={settings.cards} all={CARDS} most={CARDS.length} name={(item) => t(cardNames[item]!)} onChange={(cards) => set({ cards })} />
      {shops.length > 1 && <><Head>{t("Shop at opening")}</Head><Row><Choice label={t("The last one used")} on={!known} onPress={() => set({ startShop: null })} />{shops.map((shop) => <Choice key={shop.id} label={shop.name} on={settings.startShop === shop.id} onPress={() => set({ startShop: shop.id })} />)}</Row></>}
    </Page>
  );
}

function Feel() {
  const { t, settings, set, motion } = usePrefs();
  return (
    <Page standalone about={t("Settings")}>
      <Title>{t("Touch and motion")}</Title>
      <Fluid style={{ height: 150 }} />
      <Head>{t("Motion")}</Head>
      <Row>{MOTIONS.map((item) => <Choice key={item} label={t({ full: "Full", calm: "Calm", off: "Off" }[item])} on={settings.motion === item} onPress={() => set({ motion: item })} />)}</Row>
      {motion === "off" && settings.motion !== "off" && <Body muted>{t("Your phone asks for less motion, or saves its battery: nothing moves for now.")}</Body>}
      <View>
        <Line title={t("Vibration under the finger")} right={<Toggle label={t("Vibration under the finger")} value={settings.haptics} onChange={(on) => set({ haptics: on })} />} />
        <Line title={t("Sounds inside the app")} right={<Toggle label={t("Sounds inside the app")} value={settings.appSounds} onChange={(on) => { set({ appSounds: on }); if (on) chime({ ...settings, appSounds: true }, "done"); }} />} />
      </View>
    </Page>
  );
}

function Assistant() {
  const { t, changes, undo, colors, locale, gap } = usePrefs();
  return (
    <Page standalone about={t("Settings")}>
      <Title>{t("Assistant")}</Title>
      <Body>{t("Ask ChatGPT or Claude: \u201cput my StarScale app in dark mode, no sound at night\u201d. It changes here by itself.")}</Body>
      <Body muted>{t("It can only change the look, the tabs and the alerts. Never your money, your shops or your access.")}</Body>
      <Head>{t("What it changed")}</Head>
      {!changes.length && <Body muted>{t("Nothing yet.")}</Body>}
      {changes.map((one) => (
        <View key={one.id} style={{ borderTopWidth: 1, borderColor: colors.rule, paddingVertical: gap(12), gap: 6 }}>
          {Object.entries(one.after).map(([path, value]) => <Text key={path} style={{ color: colors.ink, fontFamily: font.bold, fontSize: 16, lineHeight: 22 }}>{settingWords(path, value, t)}</Text>)}
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <Text style={{ color: colors.muted, fontFamily: font.regular, fontSize: 14 }}>{new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(one.at))}</Text>
            {one.undone ? <Text style={{ minHeight: 44, textAlignVertical: "center", color: colors.muted, fontFamily: font.medium, fontSize: 15 }}>{t("Undone")}</Text> : <Tap onPress={() => void undo(one.id)} style={{ minHeight: 44, justifyContent: "center" }}><Text style={{ color: colors.blue, fontFamily: font.bold, fontSize: 15 }}>{t("Undo")}</Text></Tap>}
          </View>
        </View>
      ))}
    </Page>
  );
}

type Devices = { devices: { id: string; name: string; model: string | null; created_at: string; last_seen_at: string; push: boolean; current: boolean }[] };
function Phone() {
  const { t, colors, locale } = usePrefs();
  const { signOut, deviceName } = useAuth();
  const router = useRouter();
  const devices = useData<Devices>("/api/mobile/v1/devices");
  const [step, setStep] = useState<"idle" | "checking" | "ready" | "none" | "failed">("idle"), [unlink, setUnlink] = useState<string | null>(null), [leaving, setLeaving] = useState(false);
  const when = (value: string) => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)), current = devices.data?.devices.find((item) => item.current);
  async function check() {
    setStep("checking");
    try {
      if (!(await Updates.checkForUpdateAsync()).isAvailable) return setStep("none");
      await Updates.fetchUpdateAsync();
      setStep("ready");
    } catch { setStep("failed"); }
  }
  return (
    <Page standalone about={t("Settings")} refresh={devices.refresh}>
      <Title>{t("This phone")}</Title>
      <View><Line first title={current?.name ?? deviceName} text={current?.model} value={`${t("Version")} ${appVersion() || Constants.expoConfig?.version}`} /></View>
      <Button label={step === "ready" ? t("Restart to apply") : step === "checking" ? t("Checking…") : t("Check for an update")} onPress={() => (step === "ready" ? Updates.reloadAsync() : check())} />
      {step === "none" && <Body muted>{t("You are up to date.")}</Body>}
      {step === "failed" && <Body style={{ color: colors.danger }}>{t("The update server did not answer. Try again later.")}</Body>}
      <Head>{t("Phones on your account")}</Head>
      <View>{devices.data?.devices.map((item, index) => <Line key={item.id} first={!index} title={item.name} text={`${t("Last seen")} ${when(item.last_seen_at)}`} value={item.current ? t("this phone") : undefined} right={item.current ? undefined : <Tap onPress={() => setUnlink(item.id)} style={{ minHeight: 44, justifyContent: "center", paddingLeft: 12 }}><Text style={{ color: colors.danger, fontFamily: font.bold, fontSize: 15 }}>{t("Unlink")}</Text></Tap>} />)}</View>
      <Button label={t("Sign out of this phone")} kind="quiet" onPress={() => setLeaving(true)} />
      <Confirm visible={unlink !== null} title={t("Unlink this phone?")} text={t("It will stop receiving alerts and must sign in again.")} action={t("Unlink")} danger onCancel={() => setUnlink(null)} onConfirm={async () => { await api(`/api/mobile/v1/devices?id=${unlink}`, { method: "DELETE" }).catch(() => undefined); setUnlink(null); await devices.refresh(); }} />
      <Confirm visible={leaving} title={t("Sign out?")} text={t("This phone is unlinked from your account.")} action={t("Sign out")} danger onCancel={() => setLeaving(false)} onConfirm={async () => { await signOut(); if (router.canDismiss()) router.dismissAll(); }} />
    </Page>
  );
}
