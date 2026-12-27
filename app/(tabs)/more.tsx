import { useRouter } from "expo-router";
import { Text, useWindowDimensions, View } from "react-native";
import { Icon, type IconName } from "@/components/icons";
import { Line, Page, Tap, Title } from "@/components/ui";
import { pathOf, places, type Place } from "@/lib/places";
import { font, usePrefs } from "@/lib/prefs";
import { homeWidgets } from "@/modules/home-widgets";
import { TABS } from "@/lib/settings-rules";

/** Every page, the ones that are not tabs first. */
export default function More() {
  const { t, colors, settings, open, gap } = usePrefs();
  const router = useRouter(), { width } = useWindowDimensions();
  const rest = TABS.filter((tab) => open.includes(tab) && !settings.tabs.includes(tab));
  const tile = (key: string, name: string, icon: IconName, go: () => void) => (
    <Tap key={key} onPress={go} style={{ width: (width - 50) / 2, minHeight: gap(116), padding: gap(16), justifyContent: "space-between", backgroundColor: colors.card, borderWidth: 1, borderColor: colors.rule }}>
      <Icon name={icon} color={colors.blue} size={30} />
      <Text style={{ color: colors.ink, fontFamily: font.bold, fontSize: 17, lineHeight: 21, letterSpacing: -0.3 }}>{name}</Text>
    </Tap>
  );
  return (
    <Page>
      <Title>{t("More")}</Title>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {rest.map((tab: Place) => tile(tab, t(places[tab].name), places[tab].icon, () => router.navigate(pathOf(tab))))}
        {open.includes("library") && tile("files", t("Prompts and files"), "files", () => router.push("/files"))}
      </View>
      <View style={{ marginTop: gap(8) }}>
        {homeWidgets && <Line title={t("Home screen widgets")} icon="library" onPress={() => void homeWidgets?.openGallery()} />}
        <Line title={t("Settings")} icon="settings" onPress={() => router.push("/settings")} />
        <Line title={t("Alerts and sounds")} icon="sound" onPress={() => router.push("/alerts")} />
      </View>
    </Page>
  );
}
