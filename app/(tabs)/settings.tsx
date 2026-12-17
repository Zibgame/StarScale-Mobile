import Constants from "expo-constants";
import * as Updates from "expo-updates";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Body, Button, Card, Choice, Confirm, Label, Page, Row, Title } from "@/components/ui";
import { useAlertPrefs } from "@/lib/alertPrefs";
import { api } from "@/lib/api";
import { appVersion, useAuth } from "@/lib/auth";
import { localeNames, locales, type Locale } from "@/lib/i18n";
import { font, usePrefs, type Mode } from "@/lib/prefs";
import { useData } from "@/lib/useData";

type Devices = { devices: { id: string; name: string; model: string | null; created_at: string; last_seen_at: string; push: boolean; current: boolean }[] };

export default function Settings() {
  const { t, colors, mode, setMode, locale, setLocale } = usePrefs();
  const { signOut, deviceName } = useAuth();
  const { update } = useAlertPrefs(locale);
  const router = useRouter();
  const devices = useData<Devices>("/api/mobile/v1/devices");
  const [update_, setUpdate] = useState<"idle" | "checking" | "ready" | "none" | "failed">("idle");
  const [unlink, setUnlink] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const fmt = (value: string) => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
  const current = devices.data?.devices.find((item) => item.current);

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

      <Card>
        <Label>{t("Alerts and sounds")}</Label>
        <Body muted>{t("A tone and vibration per alert type, and a different one for each shop.")}</Body>
        <Button label={t("Open alerts and sounds")} onPress={() => router.push("/alerts")} />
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
