import { useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { Body, Label, Page, Title } from "@/components/ui";
import { font, usePrefs } from "@/lib/prefs";
import { useShops } from "@/lib/shops";

export default function Tools() {
  const { t, colors } = usePrefs();
  const { shop } = useShops();
  const router = useRouter();
  const tools = [
    { href: "/tool/ai", name: t("AI Listings"), text: t("Turn textures into listing photos"), accent: "#2047FD" },
    { href: "/tool/sheets", name: t("Sheet Sync"), text: t("Orders to a sheet, tracking to Etsy"), accent: "#1AB86B" },
    { href: "/tool/cleandrop", name: t("CleanDrop"), text: t("Clean images in a batch"), accent: "#FA850F" },
  ] as const;
  return (
    <Page>
      <Title accent={t("Tools")}>{t("Your")}</Title>
      {shop && <Body muted>{t("Everything here acts on {shop} only.", { shop: shop.name })}</Body>}
      {tools.map((tool) => (
        <Pressable key={tool.href} accessibilityRole="button" onPress={() => router.push(tool.href)} style={{ backgroundColor: colors.card, borderWidth: 1, borderColor: colors.rule, flexDirection: "row" }}>
          <View style={{ width: 6, backgroundColor: tool.accent }} />
          <View style={{ padding: 18, gap: 4, flex: 1 }}>
            <Label>{tool.name === t("CleanDrop") ? "01" : tool.name === t("Sheet Sync") ? "02" : "03"}</Label>
            <Text style={{ color: colors.ink, fontFamily: font.bold, fontSize: 24, letterSpacing: -0.8 }}>{tool.name}</Text>
            <Body muted>{tool.text}</Body>
          </View>
        </Pressable>
      ))}
    </Page>
  );
}
