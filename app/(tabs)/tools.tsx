import { Text } from "react-native";
import { Card, Screen } from "@/components/Screen";
import { usePrefs } from "@/lib/prefs";

export default function Tools() {
  const { t, colors } = usePrefs();
  const tools = [
    { name: "AI Listings", text: "Turn textures into listing photos" },
    { name: "Sheet Sync", text: "Orders to a sheet, tracking to Etsy" },
    { name: "CleanDrop", text: "Clean images in a batch" },
  ];
  return (
    <Screen title={t("Tools")}>
      {tools.map((tool) => (
        <Card key={tool.name} accent={colors.blue}>
          <Text style={{ color: colors.ink, fontSize: 22, fontWeight: "700" }}>{t(tool.name)}</Text>
          <Text style={{ color: colors.muted }}>{t(tool.text)}</Text>
          <Text style={{ color: colors.blue, fontWeight: "700", marginTop: 6 }}>{t("Coming next")}</Text>
        </Card>
      ))}
    </Screen>
  );
}
