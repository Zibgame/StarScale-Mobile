import Constants from "expo-constants";
import * as Updates from "expo-updates";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Card, Screen } from "@/components/Screen";
import { localeNames, locales, type Locale } from "@/lib/i18n";
import { usePrefs, type Mode } from "@/lib/prefs";

function Choice({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const { colors } = usePrefs();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ minHeight: 44, paddingHorizontal: 14, justifyContent: "center", borderWidth: 1, borderColor: on ? colors.blue : colors.rule, backgroundColor: on ? colors.blue : "transparent" }}>
      <Text style={{ color: on ? "#fff" : colors.ink, fontWeight: "600" }}>{label}</Text>
    </Pressable>
  );
}

export default function Settings() {
  const { t, colors, mode, setMode, locale, setLocale } = usePrefs();
  const [update, setUpdate] = useState<"idle" | "checking" | "ready" | "none" | "failed">("idle");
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
  const label = { color: colors.muted, fontSize: 13, marginBottom: 8 };
  return (
    <Screen title={t("Settings")}>
      <Card>
        <Text style={label}>{t("Theme")}</Text>
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          {(["system", "light", "dark"] as Mode[]).map((item) => <Choice key={item} label={t(item === "system" ? "System" : item === "light" ? "Light" : "Dark")} on={mode === item} onPress={() => setMode(item)} />)}
        </View>
      </Card>
      <Card>
        <Text style={label}>{t("Language")}</Text>
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          {locales.map((item: Locale) => <Choice key={item} label={localeNames[item]} on={locale === item} onPress={() => setLocale(item)} />)}
        </View>
      </Card>
      <Card>
        <Text style={label}>{t("Notifications")}</Text>
        <Text style={{ color: colors.ink }}>{t("Sale alerts")} · {t("Tracking alerts")}</Text>
        <Text style={{ color: colors.muted }}>{t("Coming next")}</Text>
      </Card>
      <Card>
        <Text style={label}>{t("Updates")}</Text>
        <Text style={{ color: colors.ink }}>{t("Version")} {Constants.expoConfig?.version}</Text>
        <Pressable accessibilityRole="button" disabled={update === "checking"} onPress={() => (update === "ready" ? void Updates.reloadAsync() : void check())} style={{ marginTop: 10, minHeight: 48, justifyContent: "center", alignItems: "center", backgroundColor: colors.blue }}>
          <Text style={{ color: "#fff", fontWeight: "700" }}>{update === "ready" ? t("Restart to apply") : update === "checking" ? t("Checking…") : t("Check for an update")}</Text>
        </Pressable>
        {update === "none" && <Text style={{ color: colors.muted }}>{t("You are up to date.")}</Text>}
        {update === "failed" && <Text style={{ color: colors.danger }}>{t("The update server did not answer. Try again later.")}</Text>}
      </Card>
    </Screen>
  );
}
