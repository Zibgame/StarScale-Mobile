import Constants from "expo-constants";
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
        <Text style={{ color: colors.muted }}>{t("Coming next")}</Text>
      </Card>
    </Screen>
  );
}
