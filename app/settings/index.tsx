import { useRouter } from "expo-router";
import { useState } from "react";
import { TextInput, View } from "react-native";
import { Icon, type IconName } from "@/components/icons";
import { Button, Confirm, Empty, Line, Page, Title } from "@/components/ui";
import { font, usePrefs } from "@/lib/prefs";
import { homeWidgets } from "@/modules/home-widgets";
import { defaults, flat } from "@/lib/settings-rules";
import { accentNames, settingNames, settingWords } from "@/lib/settings-words";

type Group = "look" | "home" | "sounds" | "notice" | "feel" | "assistant" | "phone";
/** What is found in each part, as it is written there. */
const inside: Record<Group, string[]> = {
  look: ["Theme", "Colour", ...Object.values(accentNames), "Spacing", "Language", "Hide amounts"], home: ["Tabs", "Home cards", "Shop at opening"],
  sounds: ["Quiet hours", "Alert sounds", "Vibration", "New sale", "Tracking numbers", "Scheduled listing on sale", "Custom sound"], notice: ["Logo", "Flag", "Product photo", "Large picture"], feel: ["Motion", "Vibration under the finger", "Sounds inside the app"], assistant: ["ChatGPT", "Claude", "Undo"], phone: ["Updates", "Phones on your account", "Sign out of this phone", "Version"],
};
const names: Record<Group, { title: string; icon: IconName }> = { look: { title: "Look", icon: "look" }, home: { title: "Home and tabs", icon: "library" }, sounds: { title: "Alerts and sounds", icon: "sound" }, notice: { title: "Sale notification", icon: "bell" }, feel: { title: "Touch and motion", icon: "touch" }, assistant: { title: "Assistant", icon: "spark" }, phone: { title: "This phone", icon: "phone" } };
const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export default function Settings() {
  const { t, colors, settings, set, changes, gap } = usePrefs();
  const router = useRouter();
  const [words, setWords] = useState(""), [asking, setAsking] = useState(false);
  const q = plain(words.trim());
  const go = (group: Group) => (group === "sounds" ? router.push("/alerts") : group === "notice" ? router.push("/notice") : router.push({ pathname: "/settings/[group]", params: { group } }));
  const now: Partial<Record<Group, string>> = { look: `${t({ system: "System", light: "Light", dark: "Dark" }[settings.theme])}, ${t(accentNames[settings.accent])}`, feel: settingWords("motion", settings.motion, t), sounds: settings.quiet.on ? `${settings.quiet.from} – ${settings.quiet.to}` : undefined, assistant: changes.length ? (changes.length === 1 ? t("1 change") : t("{count} changes", { count: changes.length })) : undefined };
  const found = (Object.keys(names) as Group[]).flatMap((group) => [names[group].title, ...inside[group]].filter((item) => plain(t(item)).includes(q)).map((item) => ({ group, item })));
  return (
    <Page standalone>
      <Title>{t("Settings")}</Title>
      <View style={{ flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: colors.rule, backgroundColor: colors.card, paddingLeft: 14 }}>
        <Icon name="ideas" color={colors.muted} size={20} />
        <TextInput value={words} onChangeText={setWords} accessibilityLabel={t("Search the settings")} placeholder={t("Search the settings")} placeholderTextColor={colors.muted} autoCorrect={false} returnKeyType="search" style={{ flex: 1, minHeight: 54, paddingHorizontal: 12, color: colors.ink, fontFamily: font.regular, fontSize: 17 }} />
      </View>
      {q ? <View>{found.map(({ group, item }, index) => <Line key={`${group}-${item}`} first={!index} title={t(item)} text={item === names[group].title ? null : t(names[group].title)} icon={names[group].icon} onPress={() => go(group)} />)}{homeWidgets && plain(t("Home screen widgets")).includes(q) && <Line title={t("Home screen widgets")} icon="library" onPress={() => void homeWidgets?.openGallery()} />}{!found.length && !(homeWidgets && plain(t("Home screen widgets")).includes(q)) && <Empty text={t("Nothing found. Try other words.")} />}</View> : (
        <View>{(Object.keys(names) as Group[]).map((group, index) => <Line key={group} first={!index} title={t(names[group].title)} text={now[group]} icon={names[group].icon} onPress={() => go(group)} />)}{homeWidgets && <Line title={t("Home screen widgets")} icon="library" onPress={() => void homeWidgets?.openGallery()} />}</View>
      )}
      {!q && <View style={{ marginTop: gap(12) }}><Button label={t("Reset the settings")} kind="quiet" onPress={() => setAsking(true)} /></View>}
      <Confirm visible={asking} title={t("Reset the settings?")} text={t("Look, tabs, sounds and quiet hours go back to how they were at first. Your shops and your language do not change.")} action={t("Reset")} onCancel={() => setAsking(false)}
        onConfirm={() => { const { language: _, "quiet.zone": __, ...rest } = flat(defaults); set(Object.fromEntries(Object.entries(rest).filter(([path]) => !path.startsWith("notice.")))); setAsking(false); }} />
    </Page>
  );
}
