import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Switch, Text, View } from "react-native";
import { Body, Button, Card, Choice, Label, Page, Row, Title } from "@/components/ui";
import { canImportTone, channelReport, enablePush, importTone, installServerTone, preview, testLocal } from "@/lib/alerts";
import { useData } from "@/lib/useData";
import { customFor, tones, useAlertPrefs, type Kind, type Tone } from "@/lib/alertPrefs";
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
  const [scope, setScope] = useState<string>("all");
  const [report, setReport] = useState("");
  useEffect(() => { void enablePush().then(setPush); }, []);
  useEffect(() => { void channelReport("sale", prefs.sounds.sale, prefs.vibrate.sale, customFor(prefs, prefs.sounds.sale)).then(setReport); }, [prefs.sounds.sale, prefs.vibrate.sale]);
  const catalog = useData<{ tones: { id: string; name: string; key: string | null; ext: string | null; version: number }[] }>("/api/mobile/v1/tones");
  const builtInNames: Record<string, string> = { kaching: "Ka-ching", aurora: "Aurora", pulse: "Pulse", glass: "Glass", drop: "Drop", beam: "Beam" };
  // The list comes from the control room (names, additions, removals); the built-in list only stands in while it cannot be read.
  type Option = { value: Tone; label: string; serverId?: string; ext?: string; version?: number };
  const options: Option[] = [
    ...(catalog.data
      ? catalog.data.tones.map((tone): Option => (tone.key ? { value: tone.key as Tone, label: tone.name } : { value: `srv:${tone.id.replace(/-/g, "")}`, label: tone.name, serverId: tone.id, ext: tone.ext ?? "mp3", version: tone.version }))
      : tones.filter((tone) => tone !== "system" && tone !== "silent").map((tone): Option => ({ value: tone, label: builtInNames[tone] ?? tone }))),
    { value: "system", label: t("System sound") },
    { value: "silent", label: t("Silent") },
    ...(canImportTone && prefs.customTone ? [{ value: "custom" as Tone, label: t("Custom sound") }] : []),
  ];
  /** Picks a tone; a catalogue tone is downloaded and installed on this phone the first time (or when the owner changed the file). */
  const choose = async (option: Option, vibrate: boolean, apply: (value: Tone) => void) => {
    let installed = customFor(prefs, option.value);
    if (option.serverId) {
      const key = option.value.slice(4);
      if (!installed || prefs.installed?.[key]?.version !== option.version) {
        setMessage(t("Downloading the sound…"));
        try {
          const fresh = await installServerTone(option.serverId, option.ext ?? "mp3", option.version ?? 0, option.label);
          if (!fresh) { setMessage(t("This sound needs a newer app version.")); return; }
          update((before) => ({ ...before, installed: { ...before.installed, [key]: fresh } }));
          installed = fresh;
        } catch {
          setMessage(t("Could not download the sound. Check the connection."));
          return;
        }
        setMessage("");
      }
    }
    apply(option.value);
    preview(option.value, vibrate, installed);
  };
  const kinds: { kind: Kind; title: string }[] = [{ kind: "sale", title: t("Sale alerts") }, { kind: "tracking", title: t("Tracking alerts") }];

  return (
    <Page standalone>
      <Title accent={t("alerts")}>{t("Your")}</Title>
      <Body muted>{push === "ok" ? t("Push alerts are on for this phone.") : push === "denied" ? t("Notifications are blocked. Allow them in the phone settings.") : push === "unavailable" ? t("Remote alerts are not active yet on this build. The tests above still work.") : ""}</Body>

      {report ? <Body muted>{t("Phone check")}: {report}</Body> : null}

      {canImportTone && <Card>
        <Label>{t("Custom sound")}</Label>
        {prefs.customTone ? <Text numberOfLines={1} style={{ color: colors.ink, fontFamily: font.bold }}>{prefs.customTone.name}</Text> : <Body muted>{t("Add a sound from your files, then choose it for an alert.")}</Body>}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <View style={{ flex: 1, minWidth: 140 }}>
            <Button label={t(prefs.customTone ? "Replace sound file" : "Choose sound file")} kind="quiet" onPress={async () => {
              setMessage("");
              try {
                const customTone = await importTone();
                if (customTone) update((before) => ({ ...before, customTone }));
              } catch {
                setMessage(t("Choose an audio file under 10 MB and 30 seconds."));
              }
            }} />
          </View>
          {prefs.customTone && <Button label={t("Listen")} kind="quiet" onPress={() => preview("custom", false, prefs.customTone)} />}
        </View>
      </Card>}

      <Card>
        <Label>{t("Settings for")}</Label>
        <Row>
          <Choice label={t("All shops")} on={scope === "all"} onPress={() => setScope("all")} />
          {shops.map((shop) => <Choice key={shop.id} label={shop.name} on={scope === shop.id} onPress={() => setScope(shop.id)} />)}
        </Row>
        <Body muted>{scope === "all" ? t("The default for every shop.") : t("Only for this shop. It overrides the default.")}</Body>
      </Card>

      {scope === "all" && kinds.map(({ kind, title }) => (
        <Card key={kind}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Label style={{ flex: 1 }}>{title} · {t("all shops")}</Label>
            <AlertSwitch label={title} value={prefs.enabled[kind]} onChange={(value) => update((before) => ({ ...before, enabled: { ...before.enabled, [kind]: value } }))} />
          </View>
          {!prefs.enabled[kind] && <Body muted>{t("These alerts are off.")}</Body>}
          {prefs.enabled[kind] && <><Row>{options.map((option) => <Choice key={option.value} label={option.label} on={prefs.sounds[kind] === option.value} onPress={() => choose(option, prefs.vibrate[kind], (value) => update((before) => ({ ...before, sounds: { ...before.sounds, [kind]: value } })))} />)}</Row>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 6 }}>
            <Body>{t("Vibration")}</Body>
            <AlertSwitch label={t("Vibration")} value={prefs.vibrate[kind]} onChange={(value) => update((before) => ({ ...before, vibrate: { ...before.vibrate, [kind]: value } }))} />
          </View>
          <Button label={t("Test this alert")} kind="quiet" onPress={async () => {
            const ok = await testLocal(kind, prefs.sounds[kind], prefs.vibrate[kind], kind === "sale" ? t("New sale · {amount}", { amount: "€32.90" }) : t("{count} tracking numbers ready to send", { count: 3 }), t("Test alert: nothing was sent."), customFor(prefs, prefs.sounds[kind]));
            setMessage(ok ? t("Test sent. It arrives in a second. No sound? Check that Do Not Disturb and silent mode are off.") : t("Allow notifications for StarScale in the phone settings."));
          }} /></>}
        </Card>
      ))}
      {message ? <Body>{message}</Body> : null}

      {shops.filter((shop) => shop.id === scope).map((shop) => (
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
                  <AlertSwitch label={`${shop.name} · ${title}`} value={on} onChange={(value) => set({ [kind]: value })} />
                </View>
                {on && (
                  <Row>
                    <Choice label={t("Default")} on={!tone} onPress={() => set({ tones: { ...own?.tones, [kind]: undefined } })} />
                    {options.map((option) => <Choice key={option.value} label={option.label} on={tone === option.value} onPress={() => choose(option, prefs.vibrate[kind], (value) => set({ tones: { ...own?.tones, [kind]: value } }))} />)}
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

function AlertSwitch({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  const { colors } = usePrefs();
  return <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ false: colors.rule, true: colors.blue }} thumbColor={value ? "#F3F1EB" : colors.muted} ios_backgroundColor={colors.rule} style={{ minHeight: 44 }} />;
}
