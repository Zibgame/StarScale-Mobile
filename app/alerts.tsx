import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Switch, Text, View } from "react-native";
import { Body, Button, Card, Choice, Label, Page, Row, Title } from "@/components/ui";
import { enablePush, preview, testLocal } from "@/lib/alerts";
import { tones, useAlertPrefs, type Kind, type Tone } from "@/lib/alertPrefs";
import { font, usePrefs } from "@/lib/prefs";
import { useShops } from "@/lib/shops";

/** Everything about alerts in one place: a tone and vibration per type, then a different tone (or none) for each shop. */
export default function Alerts() {
  const { t, colors, locale } = usePrefs();
  const { shops } = useShops();
  const router = useRouter();
  const { prefs, update } = useAlertPrefs(locale);
  const [push, setPush] = useState<"unknown" | "ok" | "denied" | "unavailable">("unknown");
  const [message, setMessage] = useState("");
  useEffect(() => { void enablePush().then(setPush); }, []);
  const name = (tone: Tone) => ({ kaching: "Ka-ching", aurora: "Aurora", pulse: "Pulse", glass: "Glass", drop: "Drop", beam: "Beam", system: t("System sound"), silent: t("Silent") })[tone];
  const kinds: { kind: Kind; title: string }[] = [{ kind: "sale", title: t("Sale alerts") }, { kind: "tracking", title: t("Tracking alerts") }];

  return (
    <Page standalone>
      <Title accent={t("alerts")}>{t("Your")}</Title>
      <Body muted>{push === "ok" ? t("Push alerts are on for this phone.") : push === "denied" ? t("Notifications are blocked. Allow them in the phone settings.") : push === "unavailable" ? t("Remote alerts are not active yet on this build. The tests above still work.") : ""}</Body>

      {kinds.map(({ kind, title }) => (
        <Card key={kind}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Label style={{ flex: 1 }}>{title} · {t("all shops")}</Label>
            <Switch value={prefs.enabled[kind]} onValueChange={(value) => update((before) => ({ ...before, enabled: { ...before.enabled, [kind]: value } }))} trackColor={{ true: colors.blue }} />
          </View>
          {!prefs.enabled[kind] && <Body muted>{t("These alerts are off.")}</Body>}
          {prefs.enabled[kind] && <><Row>{tones.map((tone) => <Choice key={tone} label={name(tone)} on={prefs.sounds[kind] === tone} onPress={() => { update((before) => ({ ...before, sounds: { ...before.sounds, [kind]: tone } })); preview(tone, prefs.vibrate[kind]); }} />)}</Row>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 6 }}>
            <Body>{t("Vibration")}</Body>
            <Switch value={prefs.vibrate[kind]} onValueChange={(value) => update((before) => ({ ...before, vibrate: { ...before.vibrate, [kind]: value } }))} trackColor={{ true: colors.blue }} />
          </View>
          <Button label={t("Test this alert")} kind="quiet" onPress={async () => {
            const ok = await testLocal(kind, prefs.sounds[kind], prefs.vibrate[kind], kind === "sale" ? t("New sale · {amount}", { amount: "€32.90" }) : t("{count} tracking numbers ready to send", { count: 3 }), t("Test alert: nothing was sent."));
            setMessage(ok ? t("Test sent. It arrives in a second. No sound? Check that Do Not Disturb and silent mode are off.") : t("Allow notifications for StarScale in the phone settings."));
          }} /></>}
        </Card>
      ))}
      {message ? <Body>{message}</Body> : null}

      <Label style={{ marginTop: 8 }}>{t("Alerts by shop")}</Label>
      {shops.map((shop) => (
        <Card key={shop.id}>
          <Text style={{ color: colors.ink, fontFamily: font.bold, fontSize: 18 }}>{shop.name}</Text>
          {kinds.map(({ kind, title }) => {
            const own = prefs.shops[shop.id];
            const on = own?.[kind] !== false;
            const tone = own?.tones?.[kind];
            const set = (change: Partial<NonNullable<typeof own>>) => update((before) => ({ ...before, shops: { ...before.shops, [shop.id]: { ...before.shops[shop.id], ...change } } }));
            return (
              <View key={kind} style={{ gap: 8, borderTopWidth: 1, borderColor: colors.rule, paddingTop: 10 }}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                  <Body>{title}</Body>
                  <Switch value={on} trackColor={{ true: colors.blue }} onValueChange={(value) => set({ [kind]: value })} />
                </View>
                {on && (
                  <Row>
                    <Choice label={t("Default")} on={!tone} onPress={() => set({ tones: { ...own?.tones, [kind]: undefined } })} />
                    {tones.map((item) => <Choice key={item} label={name(item)} on={tone === item} onPress={() => { set({ tones: { ...own?.tones, [kind]: item } }); preview(item, prefs.vibrate[kind]); }} />)}
                  </Row>
                )}
              </View>
            );
          })}
        </Card>
      ))}
      <Button label={t("Back")} kind="quiet" onPress={() => router.back()} />
    </Page>
  );
}
