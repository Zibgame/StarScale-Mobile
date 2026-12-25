import { useRouter } from "expo-router";
import { Text, View } from "react-native";
import { Icon } from "@/components/icons";
import { Tap } from "@/components/ui";
import { money } from "@/lib/i18n";
import { font, usePrefs } from "@/lib/prefs";

export type Order = { order_id: number; created_at?: string | null; status?: string | null; paid?: boolean; shipped?: boolean; total: string; currency: string | null; items: { title: string; quantity: number }[]; ship_by_days: number | null; shipments?: { carrier: string; tracking_code: string }[] };
export const ordersPath = (shop: string) => `/api/mobile/v1/orders?shop=${shop}`;

/** The deadline in one word, and how pressing it is. */
export function useDeadline() {
  const { t, colors } = usePrefs();
  return ({ ship_by_days: days, shipped, status }: Order) => {
    if (/cancel|refund/i.test(status ?? "")) return { text: t("Cancelled"), tone: colors.muted };
    if (shipped) return { text: t("Shipped"), tone: colors.ok };
    if (days === null) return { text: "", tone: colors.muted };
    return days < 0 ? { text: t("Late"), tone: colors.danger } : days < 1 ? { text: t("Today"), tone: colors.warn } : { text: t("{count} d", { count: Math.ceil(days) }), tone: days < 2 ? colors.warn : colors.muted };
  };
}
export function OrderLine({ order, shop }: { order: Order; shop: string }) {
  const { colors, locale, settings, gap, t } = usePrefs();
  const router = useRouter(), due = useDeadline()(order), units = order.items.reduce((sum, item) => sum + item.quantity, 0);
  return (
    <Tap sink={0.985} onPress={() => router.push({ pathname: "/order", params: { shop, order: String(order.order_id) } })} style={{ flexDirection: "row", alignItems: "center", gap: 14, minHeight: gap(70), paddingVertical: gap(10), borderTopWidth: 1, borderColor: colors.rule }}>
      <View style={{ width: 4, alignSelf: "stretch", backgroundColor: due.tone === colors.muted ? colors.rule : due.tone }} />
      <View style={{ flex: 1, gap: 3 }}>
        <Text numberOfLines={2} style={{ color: colors.ink, fontFamily: font.bold, fontSize: 16, lineHeight: 21 }}>{order.items[0]?.title ?? `#${order.order_id}`}</Text>
        <Text numberOfLines={1} style={{ color: colors.muted, fontFamily: font.regular, fontSize: 14 }}>{units > 1 ? `${t("{count} items", { count: units })} · ` : ""}{settings.hideAmounts ? `#${order.order_id}` : order.currency ? money(locale, Number(order.total), order.currency) : order.total}</Text>
      </View>
      <Text style={{ color: due.tone, fontFamily: font.bold, fontSize: 14 }}>{due.text}</Text>
      <Icon name="next" color={colors.muted} size={16} />
    </Tap>
  );
}
