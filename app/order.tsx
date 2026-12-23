import { useLocalSearchParams } from "expo-router";
import { Linking, Share, Text, View } from "react-native";
import { ordersPath, useDeadline, type Order } from "@/components/orders";
import { Bones, Button, Failure, Head, Line, Page } from "@/components/ui";
import { money } from "@/lib/i18n";
import { font, usePrefs } from "@/lib/prefs";
import { useShops } from "@/lib/shops";
import { useData } from "@/lib/useData";

/** One order: what to prepare, until when, and its parcels. The buyer's name and address stay on Etsy. */
export default function OrderPage() {
  const { t, colors, locale, settings } = usePrefs();
  const { shop: id, order } = useLocalSearchParams<{ shop: string; order: string }>();
  const { shops } = useShops(), shop = shops.find((item) => item.id === id), due = useDeadline();
  const state = useData<{ order: Order }>(shop && order ? `${ordersPath(shop.id)}&order=${order}` : null), one = state.data?.order, how = one && due(one);
  return (
    <Page standalone about={`${shop?.name ?? ""} · #${order}`} refresh={state.refresh} footer={<Button label={`${t("Open on Etsy")} ↗`} onPress={() => Linking.openURL(`https://www.etsy.com/your/orders/sold?order_id=${order}`)} />}>
      {!one && (state.error ? <Failure error={state.error} retry={() => void state.refresh()} /> : <Bones />)}
      {one && how && <>
        <View style={{ gap: 4 }}>
          <Text accessibilityRole="header" style={{ color: how.tone === colors.muted ? colors.ink : how.tone, fontFamily: font.bold, fontSize: 34, lineHeight: 40, letterSpacing: -1.2 }}>{one.shipped || !how.text ? how.text || t("To ship") : how.text === t("Late") ? how.text : t("To ship: {when}", { when: how.text })}</Text>
          <Text style={{ color: colors.muted, fontFamily: font.medium, fontSize: 16 }}>{[settings.hideAmounts ? null : one.currency ? money(locale, Number(one.total), one.currency) : one.total, one.created_at ? new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(one.created_at)) : null].filter(Boolean).join(" · ")}</Text>
        </View>
        <Head>{t("To prepare")}</Head>
        <View>{one.items.map((item, index) => <Line key={index} first={!index} title={item.title} value={`${item.quantity}×`} tone={item.quantity > 1 ? colors.warn : colors.ink} />)}</View>
        {one.shipments?.length ? <><Head>{t("Parcels")}</Head><View>{one.shipments.map((parcel, index) => <Line key={index} first={!index} title={parcel.tracking_code} text={parcel.carrier} onPress={() => void Share.share({ message: parcel.tracking_code })} />)}</View></> : null}
      </>}
    </Page>
  );
}
