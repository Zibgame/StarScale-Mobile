import { Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Fluid } from "@/components/Fluid";
import { Body, Button, Symbol } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { font, usePrefs } from "@/lib/prefs";

/** The only screen before sign-in: one sentence, one button. */
export default function Connect() {
  const { t } = usePrefs();
  const { connect, busy, error } = useAuth();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: "#0C0E13" }}>
      <Fluid style={{ position: "absolute", left: 0, right: 0, top: 0, height: "62%" }} />
      <View style={{ flex: 1, padding: 24, justifyContent: "space-between", paddingTop: insets.top + 56, paddingBottom: insets.bottom + 28 }}>
        <Symbol size={56} />
        <View style={{ gap: 18 }}>
          <Text style={{ color: "#fff", fontFamily: font.bold, fontSize: 46, letterSpacing: -2, lineHeight: 48 }}>
            {t("Your shops.")}{"\n"}{t("In your pocket.")}
            <Text style={{ fontFamily: font.serif, color: "#71B9FF", fontSize: 50 }}> {t("Live.")}</Text>
          </Text>
          <Body style={{ color: "#C9CCD6" }}>{t("Sign in on starscale.app with your account, then come back here. This phone stays linked until you unlink it.")}</Body>
          {error && <Text style={{ color: "#FF8A80", fontFamily: font.medium }}>{error === "offline" ? t("No connection.") : t("This link has expired. Start again.")}</Text>}
          <Button label={t("Sign in")} onPress={connect} busy={busy} />
        </View>
      </View>
    </View>
  );
}
