import { Text } from "react-native";
import { Card, Screen } from "@/components/Screen";
import { demoToday } from "@/lib/demo";
import { day, money } from "@/lib/i18n";
import { usePrefs } from "@/lib/prefs";
import { useShop } from "@/lib/shop";

export default function Today() {
  const { t, colors, locale } = usePrefs();
  const shop = useShop();
  const data = demoToday[shop.id]!;
  const big = { color: colors.ink, fontSize: 40, fontWeight: "700" as const, letterSpacing: -1.5 };
  const small = { color: colors.muted, fontSize: 13 };
  return (
    <Screen title={t("Today")}>
      <Text style={small}>{day(locale, new Date())}</Text>
      {!shop.connected ? (
        <Card><Text style={[big, { fontSize: 22 }]}>{t("This shop is disconnected")}</Text></Card>
      ) : data.orders === 0 && data.toShip === 0 ? (
        <Card><Text style={[big, { fontSize: 22 }]}>{t("No order today")}</Text></Card>
      ) : (
        <>
          <Card accent={colors.blue}><Text style={small}>{t("Sales today")}</Text><Text style={big}>{money(locale, data.sales, shop.currency)}</Text></Card>
          <Card accent={colors.warn}><Text style={small}>{t("Orders to ship")}</Text><Text style={big}>{data.toShip}</Text></Card>
          <Card accent={colors.ok}><Text style={small}>{t("Tracking ready")}</Text><Text style={big}>{data.trackingReady}</Text></Card>
        </>
      )}
      <Text style={small}>{t("Demo data: not your shop yet.")}</Text>
    </Screen>
  );
}
