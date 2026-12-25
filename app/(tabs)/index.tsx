import { useIsFocused, useRouter } from "expo-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { Waiting } from "@/components/flows";
import { Icon } from "@/components/icons";
import { OrderLine, ordersPath, type Order } from "@/components/orders";
import { Cheer, Figures, MonthCard, Ranking, Stage, useMoney, type Insights } from "@/components/stage";
import { Body, Bones, Empty, Failure, Head, Page, Tap } from "@/components/ui";
import { chime, pushRegistered, testLocal } from "@/lib/alerts";
import { customFor, readAlertPrefs, shopWants, toneFor } from "@/lib/alertPrefs";
import { bigMoney, roundMoney, count, money } from "@/lib/i18n";
import { pathOf, places, type Place } from "@/lib/places";
import { font, usePrefs } from "@/lib/prefs";
import { TABS } from "@/lib/settings-rules";
import { useShops, type Shop } from "@/lib/shops";
import { useData } from "@/lib/useData";

export default function Today() {
  const { t } = usePrefs();
  const { shop, loading, error, reload } = useShops();
  if (!shop) return <Page refresh={reload}>{error ? <Failure error={{ status: 0, message: "" }} retry={reload} /> : loading ? <Bones height={90} /> : <Empty text={t("No shop on this account yet. Add one on starscale.app.")} />}</Page>;
  if (!shop.connected) return <Page refresh={reload}><Empty text={t("This shop is not connected to Etsy yet. Connect it on starscale.app, then come back.")} /></Page>;
  return <Home key={shop.id} shop={shop} />;
}

function Home({ shop }: { shop: Shop }) {
  const { t, locale, settings, open, buzz, colors } = usePrefs();
  const router = useRouter(), focused = useIsFocused();
  const cards = settings.cards, has = (card: string) => cards.includes(card), seesMoney = open.includes("insights");
  const at = useMoney(shop, focused), [away, setAway] = useState(false), [turn, setTurn] = useState(0), [beat, setBeat] = useState(0), [cheer, setCheer] = useState<string | null>(null);
  const tracking = useData<{ tracking_ready: number | null }>(has("figures") ? `/api/mobile/v1/tracking?shop=${shop.id}` : null, focused ? 180_000 : 0);
  const orders = useData<{ orders: Order[] }>(has("ship") ? ordersPath(shop.id) : null, focused ? 120_000 : 0);
  // The month and the best products always speak of the last thirty days, whatever the curve shows.
  const month = useData<Insights>(seesMoney && (has("month") || has("products")) ? `/api/mobile/v1/insights?shop=${shop.id}&range=30d&lang=${locale}` : null, focused ? 600_000 : 0);
  const billing = useData<{ balance: number | null }>(has("credits") ? "/api/mobile/v1/billing" : null, focused ? 300_000 : 0);

  // A sale while the app is open: the curve lights up and the figure climbs. It also rings when the server cannot.
  const seen = useRef<{ orders: number; revenue: number } | null>(null), data = at.today.data;
  useEffect(() => {
    if (!data?.connected) return;
    const now = { orders: data.orders ?? 0, revenue: Number(Object.values(data.revenue ?? {})[0] ?? 0) }, before = seen.current;
    seen.current = now;
    if (!before || now.orders <= before.orders) return;
    const more = Math.max(0, now.revenue - before.revenue);
    setBeat((value) => value + 1); setCheer(settings.hideAmounts ? t("New sale") : `+${money(locale, more, shop.currency)}`); buzz("done"); chime(settings, "done");
    const timer = setTimeout(() => setCheer(null), 4_000);
    void (async () => {
      if (await pushRegistered()) return;
      const prefs = await readAlertPrefs();
      if (!shopWants(prefs, settings, shop.id, "sale")) return;
      const tone = toneFor(prefs, settings, shop.id, "sale");
      await testLocal("sale", tone, settings.alerts.sale.vibrate, t("New sale · {amount}", { amount: money(locale, more, shop.currency) }), shop.name, customFor(prefs, tone));
    })();
    return () => clearTimeout(timer);
  }, [data?.orders]);

  const refresh = async () => { await Promise.all([at.refresh(), tracking.refresh(), orders.refresh(), month.refresh(), billing.refresh()]); setTurn((value) => value + 1); };
  const card: Record<string, () => ReactNode> = {
    waiting: () => <Waiting shop={shop.id} active={focused} />,
    sales: () => <View><Stage money={at} active={focused && !away} beat={beat} restart={turn} onOpen={seesMoney ? () => router.navigate({ pathname: "/insights", params: { metric: at.metric, range: at.range, at: String(Date.now()) } }) : undefined} /><Cheer text={cheer} /></View>,
    figures: () => <Figures money={at} extra={[
      { key: "ship", label: t("To ship"), value: data?.to_ship, onPress: () => router.navigate(pathOf("orders")) },
      ...(open.includes("sheets") ? [{ key: "tracking", label: t("Tracking ready"), value: tracking.data?.tracking_ready, tone: tracking.data?.tracking_ready ? colors.ok : undefined, onPress: () => router.navigate(pathOf("sheets")) }] : []),
    ]} />,
    month: () => (month.data?.month ? <MonthCard data={month.data.month} currency={month.data.currency} /> : null),
    ship: () => (!orders.data ? (orders.error ? <Failure error={orders.error} retry={() => void orders.refresh()} /> : <Bones rows={2} />) : (
      <View>
        <Head side={orders.data.orders.length > 3 ? t("See all · {count}", { count: orders.data.orders.length }) : undefined} onSide={() => router.navigate(pathOf("orders"))}>{t("Orders to ship")}</Head>
        {orders.data.orders.length ? orders.data.orders.slice(0, 3).map((order) => <OrderLine key={order.order_id} order={order} shop={shop.id} />) : <Body muted>{t("Nothing waiting. Every paid order is shipped.")}</Body>}
      </View>
    )),
    products: () => (month.data?.products?.length ? <View style={{ gap: 14 }}><Head side={t("Insights")} onSide={() => router.navigate(pathOf("insights"))}>{t("Best sellers")}</Head><Ranking rows={month.data.products.slice(0, 4).map((one) => ({ key: String(one.listing), name: one.title, value: one.units, text: `${count(locale, one.units)}×`, side: settings.hideAmounts ? undefined : roundMoney(locale, one.revenue, month.data!.currency) }))} /></View> : null),
    shortcuts: () => (
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{TABS.filter((tab) => open.includes(tab) && !settings.tabs.includes(tab)).slice(0, 6).map((tab: Place) => (
        <Tap key={tab} onPress={() => router.navigate(pathOf(tab))} style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48, paddingHorizontal: 14, borderWidth: 1, borderColor: colors.rule, backgroundColor: colors.card }}><Icon name={places[tab].icon} color={colors.blue} size={20} /><Text style={{ color: colors.ink, fontFamily: font.bold, fontSize: 15 }}>{t(places[tab].name)}</Text></Tap>
      ))}</View>
    ),
    credits: () => (billing.data && billing.data.balance !== null ? <Tap onPress={() => router.navigate(pathOf("billing"))} style={{ flexDirection: "row", alignItems: "center", gap: 14, padding: 18, borderWidth: 1, borderColor: colors.rule, backgroundColor: colors.card }}><Icon name="billing" color={colors.blue} /><Text style={{ flex: 1, color: colors.ink, fontFamily: font.bold, fontSize: 18 }}>{t("{count} credits", { count: count(locale, billing.data.balance) })}</Text><Icon name="next" color={colors.muted} size={18} /></Tap> : null),
  };
  return (
    <Page refresh={refresh} onAway={setAway} flush={cards[0] === "sales"}>
      {cards.map((name) => <View key={name} style={name === "waiting" ? { marginBottom: -4 } : undefined}>{card[name]?.()}</View>)}
      {!cards.length && <Empty text={t("This page is empty. Choose what it shows.")} action={t("Choose the cards")} onPress={() => router.push("/settings/home")} />}
    </Page>
  );
}
