import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Linking, ScrollView, Text, View } from "react-native";
import { amountNames, AmountSheet } from "@/components/amount";
import { Icon } from "@/components/icons";
import { Body, Button, Choice, Head, Line, Page, Row, Sheet, Tap, Title, Toggle } from "@/components/ui";
import { canImportTone, enablePush, importTone, installServerTone, preview, readySounds, testLocal } from "@/lib/alerts";
import { amountFor, customFor, toneOf, useAlertPrefs, type Kind, type Tone } from "@/lib/alertPrefs";
import { font, usePrefs } from "@/lib/prefs";
import { ALERTS, BUILT_IN, EXTRA_SOUNDS, type Alert } from "@/lib/settings-rules";
import { alertNames, soundNames } from "@/lib/settings-words";
import { useShops } from "@/lib/shops";
import { useData } from "@/lib/useData";

type Option = { value: string; label: string; server?: { id: string; ext: string; version: number } };
/** What a sound is chosen for: every shop, or one of them. */
type For = { alert: Alert; shop?: string };

/** When the phone rings, how, and when it keeps quiet. Touching a sound plays it. */
export default function Alerts() {
  const { t, colors, settings, set, buzz } = usePrefs();
  const { shops } = useShops();
  const router = useRouter();
  const { prefs, update } = useAlertPrefs();
  const [push, setPush] = useState<"unknown" | "ok" | "denied" | "unavailable">("unknown"), [message, setMessage] = useState(""), [choosing, setChoosing] = useState<For | null>(null), [scope, setScope] = useState("all"), [amounts, setAmounts] = useState(false);
  useEffect(() => { void enablePush().then(setPush); }, []);
  const catalog = useData<{ tones: { id: string; name: string; key: string | null; ext: string | null; version: number }[] }>("/api/mobile/v1/tones");
  // The names, additions and removals of the control room, then the sounds that came with this version.
  const options: Option[] = [
    ...(catalog.data ? catalog.data.tones.map((tone): Option => (tone.key ? { value: tone.key, label: tone.name } : { value: `srv:${tone.id.replace(/-/g, "")}`, label: tone.name, server: { id: tone.id, ext: tone.ext ?? "mp3", version: tone.version } })) : BUILT_IN.filter((tone) => tone !== "system" && tone !== "silent").map((tone): Option => ({ value: tone, label: soundNames[tone]! }))),
    ...(canImportTone ? Object.keys(EXTRA_SOUNDS).map((tone): Option => ({ value: tone, label: t(soundNames[tone]!) })) : []),
    ...(canImportTone && prefs.customTone ? [{ value: "device", label: prefs.customTone.name }] : []),
    { value: "system", label: t("System sound") }, { value: "silent", label: t("Silent") },
  ];
  const nameOf = (sound: string) => options.find((option) => option.value === (sound === "custom" ? "device" : sound))?.label ?? t(soundNames[sound] ?? "Catalogue sound");
  /** Sounds of one shop are kept under the name they have on this phone. */
  const own = choosing?.shop ? prefs.shops[choosing.shop]?.tones?.[choosing.alert as Kind] : undefined;
  const local = (sound: string) => (sound === "device" ? "custom" : Object.hasOwn(EXTRA_SOUNDS, sound) ? `srv:${EXTRA_SOUNDS[sound as keyof typeof EXTRA_SOUNDS].id}` : sound) as Tone;
  const setShop = (shop: string, change: Partial<(typeof prefs.shops)[string]>) => { update((before) => ({ ...before, shops: { ...before.shops, [shop]: { ...before.shops[shop], ...change } } })); void readySounds(settings); };

  async function choose(option: Option) {
    if (!choosing) return;
    const { alert, shop } = choosing;
    setMessage("");
    if (option.server) {
      const key = option.value.slice(4);
      if (prefs.installed?.[key]?.version !== option.server.version) {
        setMessage(t("Downloading the sound…"));
        try {
          const fresh = await installServerTone(option.server.id, option.server.ext, option.server.version, option.label);
          if (!fresh) return setMessage(t("This sound needs a newer app version."));
          update((before) => ({ ...before, installed: { ...before.installed, [key]: fresh } }));
        } catch { return setMessage(t("Could not download the sound. Check the connection.")); }
        setMessage("");
      }
    }
    preview(option.value, settings.alerts[alert].vibrate && settings.haptics, option.value === "device" ? prefs.customTone : option.server ? customFor(prefs, option.value as Tone) : undefined);
    if (!shop) return set({ [`alerts.${alert}.sound`]: option.value });
    // One shop only: the sound is installed first, whatever rings for the others.
    await readySounds({ ...settings, alerts: { ...settings.alerts, [alert]: { ...settings.alerts[alert], sound: option.value } } });
    setShop(shop, { tones: { ...prefs.shops[shop]?.tones, [alert]: local(option.value) } });
  }
  async function test(alert: Alert) {
    const { sound, vibrate } = settings.alerts[alert], tone = toneOf(prefs, sound);
    const ok = await testLocal(alert, tone, vibrate, alert === "sale" ? t("New sale · {amount}", { amount: "€32.90" }) : t(alertNames[alert]), t("Test alert: nothing was sent."), customFor(prefs, tone));
    setMessage(ok ? t("Test sent. It arrives in a second. No sound? Check that Do Not Disturb and silent mode are off.") : t("Allow notifications for StarScale in the phone settings."));
  }
  const step = (path: "from" | "to", by: number) => { const [hour, minute] = settings.quiet[path].split(":").map(Number), at = (hour! * 60 + minute! + by + 1440) % 1440; buzz("tick"); set({ [`quiet.${path}`]: `${String(Math.floor(at / 60)).padStart(2, "0")}:${String(at % 60).padStart(2, "0")}` }); };
  const clock = (path: "from" | "to", label: string) => (
    <View style={{ flex: 1, borderWidth: 1, borderColor: colors.rule, backgroundColor: colors.card, padding: 12, gap: 4 }}>
      <Text style={{ color: colors.muted, fontFamily: font.medium, fontSize: 14 }}>{label}</Text>
      <Text style={{ color: colors.ink, fontFamily: font.bold, fontSize: 30, letterSpacing: -1, fontVariant: ["tabular-nums"] }}>{settings.quiet[path]}</Text>
      <View style={{ flexDirection: "row", gap: 8 }}>{([["down", -30], ["up", 30]] as const).map(([icon, by]) => <Tap key={icon} label={`${label} ${by > 0 ? "+" : "−"}30 min`} onPress={() => step(path, by)} style={{ flex: 1, height: 46, borderWidth: 1, borderColor: colors.rule, alignItems: "center", justifyContent: "center" }}><Icon name={icon} color={colors.ink} size={18} /></Tap>)}</View>
    </View>
  );
  const shop = shops.find((one) => one.id === scope), chosen = choosing && (choosing.shop ? own ?? "" : settings.alerts[choosing.alert].sound);

  return (
    <Page standalone about={t("Settings")}>
      <Title>{t("Alerts and sounds")}</Title>
      {(push === "denied" || push === "unavailable") && <View style={{ borderWidth: 1, borderColor: colors.danger, padding: 16, gap: 12 }}><Text style={{ color: colors.danger, fontFamily: font.bold, fontSize: 16, lineHeight: 22 }}>{push === "denied" ? t("Notifications are blocked. Allow them in the phone settings.") : t("This phone cannot receive alerts right now.")}</Text>{push === "denied" && <Button label={t("Open the phone settings")} kind="quiet" onPress={() => Linking.openSettings()} />}</View>}
      {shops.length > 1 && <Row><Choice label={t("All shops")} on={!shop} onPress={() => setScope("all")} />{shops.map((one) => <Choice key={one.id} label={one.name} on={scope === one.id} onPress={() => setScope(one.id)} />)}</Row>}
      {!shop && ALERTS.map((alert) => {
        const { on, sound, vibrate } = settings.alerts[alert];
        return (
          <View key={alert} style={{ borderWidth: 1, borderColor: colors.rule, backgroundColor: colors.card, paddingHorizontal: 16 }}>
            <Line first title={t(alertNames[alert])} right={<Toggle label={t(alertNames[alert])} value={on} onChange={(next) => set({ [`alerts.${alert}.on`]: next })} />} />
            {on && <Line title={t("Sound")} value={nameOf(sound)} tone={colors.blue} onPress={() => { setMessage(""); setChoosing({ alert }); }} />}
            {on && alert === "sale" && <Line title={t("Amount shown")} value={t(amountNames[amountFor(prefs, undefined)])} tone={colors.blue} onPress={() => setAmounts(true)} />}
            {on && alert === "sale" && <Line title={t("Appearance")} value={t("Customise")} tone={colors.blue} onPress={() => router.push("/notice")} />}
            {on && <Line title={t("Vibration")} right={<Toggle label={`${t(alertNames[alert])}, ${t("Vibration")}`} value={vibrate} onChange={(next) => set({ [`alerts.${alert}.vibrate`]: next })} />} />}
          </View>
        );
      })}
      {shop && (["sale", "tracking"] as const).map((alert) => {
        const mine = prefs.shops[shop.id], on = settings.alerts[alert].on && mine?.[alert] !== false, tone = mine?.tones?.[alert];
        return (
          <View key={alert} style={{ borderWidth: 1, borderColor: colors.rule, backgroundColor: colors.card, paddingHorizontal: 16 }}>
            <Line first title={t(alertNames[alert])} text={settings.alerts[alert].on ? null : t("Off for all shops")} right={settings.alerts[alert].on ? <Toggle label={`${shop.name}, ${t(alertNames[alert])}`} value={on} onChange={(next) => setShop(shop.id, { [alert]: next })} /> : <View />} />
            {on && alert === "sale" && <Line title={t("Amount shown")} value={mine?.amount ? t(amountNames[mine.amount]) : t("Like the others")} tone={colors.blue} onPress={() => setAmounts(true)} />}
            {on && <Line title={t("Sound")} value={tone ? nameOf(Object.entries(EXTRA_SOUNDS).find(([, one]) => tone === `srv:${one.id}`)?.[0] ?? tone) : t("Like the others")} tone={colors.blue} onPress={() => { setMessage(""); setChoosing({ alert, shop: shop.id }); }} />}
          </View>
        );
      })}
      {!shop && <>
        <View style={{ borderWidth: 1, borderColor: colors.rule, backgroundColor: colors.card, paddingHorizontal: 16, paddingBottom: settings.quiet.on ? 16 : 0 }}>
          <Line first title={t("Quiet hours")} text={t("Alerts arrive without sound or vibration.")} icon="moon" right={<Toggle label={t("Quiet hours")} value={settings.quiet.on} onChange={(on) => set({ "quiet.on": on, ...(on ? { "quiet.zone": Intl.DateTimeFormat().resolvedOptions().timeZone } : {}) })} />} />
          {settings.quiet.on && <View style={{ flexDirection: "row", gap: 10 }}>{clock("from", t("From"))}{clock("to", t("Until"))}</View>}
        </View>
        {canImportTone && <><Head>{t("Custom sound")}</Head><View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}><Button label={t(prefs.customTone ? "Replace sound file" : "Choose sound file")} kind="quiet" onPress={async () => { setMessage(""); try { const customTone = await importTone(); if (customTone) { update((before) => ({ ...before, customTone })); void readySounds(settings); } } catch { setMessage(t("Choose an audio file under 10 MB and 30 seconds.")); } }} /></View>
          {prefs.customTone && <Button label={t("Listen")} kind="quiet" onPress={() => preview("device", false, prefs.customTone)} />}
        </View></>}
      </>}
      {message && !choosing ? <Body>{message}</Body> : null}
      <AmountSheet visible={amounts} shop={shop?.id} preview={(shop ?? shops[0])?.id} onClose={() => setAmounts(false)} onChosen={() => void readySounds(settings)} />
      <Sheet visible={choosing !== null} title={choosing ? t(alertNames[choosing.alert]) : ""} onClose={() => setChoosing(null)}>
        <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {choosing?.shop && <Choice label={t("Like the others")} on={!own} onPress={() => setShop(choosing.shop!, { tones: { ...prefs.shops[choosing.shop!]?.tones, [choosing.alert]: undefined } })} />}
          {options.map((option) => <Choice key={option.value} label={option.label} on={choosing?.shop ? chosen === local(option.value) : chosen === option.value} onPress={() => void choose(option)} />)}
        </ScrollView>
        {message ? <Body muted>{message}</Body> : null}
        {choosing && !choosing.shop && <Button label={t("Test this alert")} kind="quiet" onPress={() => test(choosing.alert)} />}
        <Button label={t("Done")} onPress={() => { setChoosing(null); setMessage(""); }} />
      </Sheet>
    </Page>
  );
}
