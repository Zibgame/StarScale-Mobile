import { useIsFocused } from "expo-router";
import { useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";
import { OrderLine, ordersPath, type Order } from "@/components/orders";
import { Bones, Choice, Empty, Failure, Row, Title } from "@/components/ui";
import { usePrefs } from "@/lib/prefs";
import { useShops } from "@/lib/shops";
import { useData } from "@/lib/useData";

/** What must leave first, then the latest orders. */
export default function Orders() {
  const { t, colors, gap } = usePrefs();
  const { shop } = useShops();
  const focused = useIsFocused();
  const [all, setAll] = useState(false), [pulling, setPulling] = useState(false);
  const state = useData<{ orders: Order[] }>(shop?.connected ? `${ordersPath(shop.id)}${all ? "&all=1" : ""}` : null, focused ? 90_000 : 0);
  const list = [...(state.data?.orders ?? [])].sort((a, b) => (all ? b.order_id - a.order_id : (a.ship_by_days ?? 999) - (b.ship_by_days ?? 999)));
  return (
    <FlatList data={list} keyExtractor={(order) => String(order.order_id)} renderItem={({ item }) => <OrderLine order={item} shop={shop!.id} />} style={{ backgroundColor: colors.bg }} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: gap(12), paddingBottom: 40 }} initialNumToRender={12} windowSize={7}
      refreshControl={<RefreshControl colors={[colors.blue]} progressBackgroundColor={colors.card} refreshing={pulling} onRefresh={async () => { setPulling(true); await state.refresh(); setPulling(false); }} />}
      ListHeaderComponent={<View style={{ gap: gap(16), marginBottom: gap(16) }}><Title>{t("Orders")}</Title><Row><Choice label={!all && state.data ? `${t("To ship")} · ${list.length}` : t("To ship")} on={!all} onPress={() => setAll(false)} /><Choice label={t("Latest")} on={all} onPress={() => setAll(true)} /></Row>{state.error && !state.data ? <Failure error={state.error} retry={() => void state.refresh()} /> : null}</View>}
      ListEmptyComponent={state.data ? <Empty text={all ? t("No order yet.") : t("Nothing waiting. Every paid order is shipped.")} /> : state.error ? <View /> : shop && !shop.connected ? <Empty text={t("This shop is not connected to Etsy yet. Connect it on starscale.app, then come back.")} /> : <Bones rows={7} />} />
  );
}
