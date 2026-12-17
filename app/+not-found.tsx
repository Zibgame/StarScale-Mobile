import { Link, Stack } from "expo-router";
import { Text, View } from "react-native";
import { usePrefs } from "@/lib/prefs";

export default function NotFound() {
  const { colors, t } = usePrefs();
  return (
    <>
      <Stack.Screen options={{ title: "StarScale" }} />
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: colors.bg }}>
        <Text style={{ color: colors.ink, fontSize: 22, fontWeight: "700" }}>404</Text>
        <Link href="/" style={{ color: colors.blue, marginTop: 12 }}>{t("Today")}</Link>
      </View>
    </>
  );
}
