import Constants from "expo-constants";
import * as Updates from "expo-updates";
import { useEffect, useState } from "react";
import { Pressable, Switch, Text, View } from "react-native";
import { Body, Button, Card, Choice, Confirm, Label, Page, Row, Title } from "@/components/ui";
import { enablePush, preview, testLocal } from "@/lib/alerts";
import { tones, useAlertPrefs, type Kind, type Tone } from "@/lib/alertPrefs";
import { api } from "@/lib/api";
import { appVersion, useAuth } from "@/lib/auth";
import { localeNames, locales, type Locale } from "@/lib/i18n";
import { font, usePrefs, type Mode } from "@/lib/prefs";
import { useShops } from "@/lib/shops";
import { useData } from "@/lib/useData";

type Devices = { devices: { id: string; name: string; model: string | null; created_at: string; last_seen_at: string; push: boolean; current: boolean }[] };

export default function Settings() {
  const { t, colors, mode, setMode, locale, setLocale } = usePrefs();
  const { shops } = useShops();
  const { signOut, deviceName } = useAuth();
  const { prefs, update } = useAlertPrefs(locale);
  const devices = useData<Devices>("/api/mobile/v1/devices");
  const [pushState, setPushState] = useState<"unknown" | "ok" | "denied" | "unavailable">("unknown");
  const [message, setMessage] = useState("");
  const [update_, setUpdate] = useState<"idle" | "checking" | "ready" | "none" | "failed">("idle");
  const [unlink, setUnlink] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => { void enablePush().then(setPushState); }, []);
  const fmt = (value: string) => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
  const current = devices.data?.devices.find((item) => item.current);
  const toneName = (tone: Tone) => ({ aurora: "Aurora", pulse: "Pulse", glass: "Glass", drop: "Drop", beam: "Beam", system: t("System sound"), silent: t("Silent") })[tone];

  async function check() {
    setUpdate("checking");
    try {
      const found = await Updates.checkForUpdateAsync();
      if (!found.isAvailable) return setUpdate("none");
      await Updates.fetchUpdateAsync();
      setUpdate("ready");
    } catch {
      setUpdate("failed");
    }
  }

  const alertBlock = (kind: Kind, title: string) => (
    <Card key={kind}>
      <Label>{title}</Label>
      <Row>
        {tones.map((tone) => (
          <Choice key={tone} label={toneName(tone)} on={prefs.sounds[kind] === tone} onPress={() => { update((before) => ({ ...before, sounds: { ...before.sounds, [kind]: tone } })); preview(tone, prefs.vibrate[kind]); }} />
        ))}
      </Row>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 6 }}>
        <Body>{t("Vibration")}</Body>
        <Switch value={prefs.vibrate[kind]} onValueChange={(value) => update((before) => ({ ...before, vibrate: { ...before.vibrate, [kind]: value } }))} trackColor={{ true: colors.blue }} />
      </View>
      <Button label={t("Test this alert")} kind="quiet" onPress={async () => {
        const ok = await testLocal(kind, prefs.sounds[kind], prefs.vibrate[kind], kind === "sale" ? t("New sale · {amount}", { amount: "€32.90" }) : t("{count} tracking numbers ready to send", { count: 3 }), t("Test alert: nothing was sent."));
        setMessage(ok ? t("Test sent. It arrives in a second.") : t("Allow notifications for StarScale in the phone settings."));
      }} />
    </Card>
  );

  return (
    <Page>
      <Title accent={t("Settings")}>{t("Your")}</Title>

      <Card>
        <Label>{t("This device")}</Label>
        <Text style={{ color: colors.ink, fontFamily: font.bold, fontSize: 20 }}>{current?.name ?? deviceName}</Text>
        <Body muted>{[current?.model, current ? `${t("Last sign-in")}: ${fmt(current.created_at)}` : null].filter(Boolean).join(" · ")}</Body>
        <Body muted>{t("Version")} {appVersion() || Constants.expoConfig?.version}</Body>
      </Card>

      <Card>
        <Label>{t("Phones on your account")}</Label>
        {devices.data?.devices.map((item) => (
          <View key={item.id} style={{ flexDirection: "row", alignItems: "center", gap: 10, borderTopWidth: 1, borderColor: colors.rule, paddingTop: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.ink, fontFamily: font.bold, fontSize: 15 }}>{item.name}{item.current ? ` · ${t("this phone")}` : ""}</Text>
              <Body muted>{item.model ? `${item.model} · ` : ""}{t("Last seen")} {fmt(item.last_seen_at)}</Body>
            </View>
            {!item.current && <Pressable accessibilityRole="button" onPress={() => setUnlink(item.id)}><Text style={{ color: colors.danger, fontFamily: font.bold }}>{t("Unlink")}</Text></Pressable>}
          </View>
        ))}
        {devices.loading && <Body muted>{t("Loading…")}</Body>}
      </Card>

      <Card>
        <Label>{t("Theme")}</Label>
        <Row>{(["system", "light", "dark"] as Mode[]).map((item) => <Choice key={item} label={t(item === "system" ? "System" : item === "light" ? "Light" : "Dark")} on={mode === item} onPress={() => setMode(item)} />)}</Row>
      </Card>
      <Card>
        <Label>{t("Language")}</Label>
        <Row>{locales.map((item: Locale) => <Choice key={item} label={localeNames[item]} on={locale === item} onPress={() => { setLocale(item); update((before) => ({ ...before })); }} />)}</Row>
      </Card>

      {alertBlock("sale", t("Sale alerts"))}
      {alertBlock("tracking", t("Tracking alerts"))}
      <Card>
        <Label>{t("Alerts by shop")}</Label>
        {shops.map((shop) => (
          <View key={shop.id} style={{ gap: 6, borderTopWidth: 1, borderColor: colors.rule, paddingTop: 10 }}>
            <Text style={{ color: colors.ink, fontFamily: font.bold }}>{shop.name}</Text>
            {(["sale", "tracking"] as const).map((kind) => (
              <View key={kind} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <Body>{kind === "sale" ? t("Sales") : t("Tracking")}</Body>
                <Switch value={prefs.shops[shop.id]?.[kind] !== false} trackColor={{ true: colors.blue }} onValueChange={(value) => update((before) => ({ ...before, shops: { ...before.shops, [shop.id]: { ...{ sale: true, tracking: true }, ...before.shops[shop.id], [kind]: value } as Record<Kind, boolean> } }))} />
              </View>
            ))}
          </View>
        ))}
        <Body muted>{pushState === "ok" ? t("Push alerts are on for this phone.") : pushState === "denied" ? t("Notifications are blocked. Allow them in the phone settings.") : pushState === "unavailable" ? t("Remote alerts are not active yet on this build. The tests above still work.") : ""}</Body>
        {message ? <Body>{message}</Body> : null}
      </Card>

      <Card>
        <Label>{t("Updates")}</Label>
        <Button label={update_ === "ready" ? t("Restart to apply") : update_ === "checking" ? t("Checking…") : t("Check for an update")} onPress={() => (update_ === "ready" ? Updates.reloadAsync() : check())} />
        {update_ === "none" && <Body muted>{t("You are up to date.")}</Body>}
        {update_ === "failed" && <Text style={{ color: colors.danger }}>{t("The update server did not answer. Try again later.")}</Text>}
      </Card>

      <Button label={t("Sign out of this phone")} kind="quiet" onPress={() => setLeaving(true)} />

      <Confirm visible={unlink !== null} title={t("Unlink this phone?")} text={t("It will stop receiving alerts and must sign in again.")} action={t("Unlink")} danger onCancel={() => setUnlink(null)} onConfirm={async () => { await api(`/api/mobile/v1/devices?id=${unlink}`, { method: "DELETE" }); setUnlink(null); await devices.refresh(); }} />
      <Confirm visible={leaving} title={t("Sign out?")} text={t("This phone is unlinked from your account.")} action={t("Sign out")} danger onCancel={() => setLeaving(false)} onConfirm={signOut} />
    </Page>
  );
}
