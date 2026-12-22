import { useIsFocused } from "expo-router";
import { useEffect, useMemo, useRef } from "react";
import { Text, useWindowDimensions, View } from "react-native";
import Svg, { Path, Rect, Text as SvgText } from "react-native-svg";
import { Fluid, type Tint } from "@/components/Fluid";
import { Waiting } from "@/components/flows";
import { Body, Card, Failure, Label, Page } from "@/components/ui";
import { pushRegistered, testLocal } from "@/lib/alerts";
import { customFor, readAlertPrefs, shopWants, toneFor } from "@/lib/alertPrefs";
import { day, money } from "@/lib/i18n";
import { font, usePrefs } from "@/lib/prefs";
import { useShops } from "@/lib/shops";
import { useData } from "@/lib/useData";

type Today = { shop: string; connected: boolean; orders?: number; items?: number; revenue?: Record<string, string>; to_ship?: number | null; tracking_ready?: number | null; sales?: { at: string; total: string; currency: string | null; items: number }[] };
type Orders = { orders: { order_id: number; total: string; currency: string | null; items: { title: string; quantity: number }[]; ship_by_days: number | null }[] };

const tints: Tint[] = [[0.125, 0.278, 0.992], [0.98, 0.52, 0.06], [0.1, 0.72, 0.42]];

/** Revenue per hour of the local day as bars, with the running total as a line: the same reading as the site's Insights. */
function Curve({ sales, width, color, muted }: { sales: NonNullable<Today["sales"]>; width: number; color: string; muted: string }) {
  const height = 150;
  const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
  const hour = new Date().getHours();
  const perHour = useMemo(() => {
    const bars = Array.from({ length: 24 }, () => 0);
    for (const sale of sales) {
      const at = new Date(sale.at).getTime();
      if (at >= midnight.getTime()) bars[Math.min(23, Math.floor((at - midnight.getTime()) / 3600000))]! += Number(sale.total);
    }
    return bars;
  }, [sales]);
  const top = Math.max(1, ...perHour);
  const total = perHour.reduce((sum, value) => sum + value, 0) || 1;
  const slot = (width - 8) / 24;
  const base = height - 22;
  let run = 0;
  const line = perHour.map((value, index) => { run += value; return `${index ? "L" : "M"}${(4 + slot * (index + 0.5)).toFixed(1)} ${(base - (run / total) * (base - 14)).toFixed(1)}`; }).slice(0, hour + 1).join(" ");
  return (
    <Svg width={width} height={height}>
      {perHour.map((value, index) => {
        const h = Math.max(value ? 4 : 1.5, (value / top) * (base - 14));
        return <Rect key={index} x={4 + slot * index + 1.5} y={base - h} width={slot - 3} height={h} fill={value ? color : muted} opacity={index === hour ? 1 : value ? 0.75 : 0.35} />;
      })}
      <Path d={line} stroke={color} strokeWidth={2} fill="none" strokeLinejoin="round" opacity={0.9} />
      {[0, 6, 12, 18].map((h) => <SvgText key={h} x={4 + slot * h} y={height - 4} fontSize={10} fill={muted}>{`${h}h`}</SvgText>)}
    </Svg>
  );
}

export default function Today() {
  const { t, colors, locale } = usePrefs();
  const { shop, loading: shopsLoading, error: shopsError, reload } = useShops();
  const focused = useIsFocused();
  const { width } = useWindowDimensions();
  const key = shop?.connected ? shop.id : null;
  const today = useData<Today>(key ? `/api/mobile/v1/today?shop=${key}&tz=${encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone)}` : null, focused ? 60_000 : 0);
  const tracking = useData<{ tracking_ready: number | null }>(key ? `/api/mobile/v1/tracking?shop=${key}` : null, focused ? 180_000 : 0);
  const orders = useData<Orders>(key ? `/api/mobile/v1/orders?shop=${key}` : null, focused ? 120_000 : 0);

  // While the app is open it rings by itself when a new order shows up (the server push does it when the app is closed, once Firebase is set up).
  const seen = useRef<{ shop: string; orders: number; revenue: number } | null>(null);
  const data0 = today.data;
  useEffect(() => {
    const data = data0;
    if (!data || !shop) return;
    const now = { shop: shop.id, orders: data.orders ?? 0, revenue: Number(Object.values(data.revenue ?? {})[0] ?? 0) };
    const before = seen.current;
    seen.current = now;
    if (!before || before.shop !== now.shop || now.orders <= before.orders) return;
    void (async () => {
      if (await pushRegistered()) return;
      const prefs = await readAlertPrefs();
      if (!shopWants(prefs, shop.id, "sale")) return;
      const tone = toneFor(prefs, shop.id, "sale");
      await testLocal("sale", tone, prefs.vibrate.sale, t("New sale · {amount}", { amount: money(locale, Math.max(0, now.revenue - before.revenue), shop.currency) }), shop.name, customFor(prefs, tone));
    })();
  }, [data0?.orders]);

  if (!shop) {
    return (
      <Page refresh={reload}>
        {shopsError ? <Failure error={{ status: 0, message: "" }} retry={reload} /> : <Body muted>{shopsLoading ? t("Loading…") : t("No shop on this account yet. Add one on starscale.app.")}</Body>}
      </Page>
    );
  }
  if (!shop.connected) {
    return <Page><Card><Label>{shop.name}</Label><Body>{t("This shop is not connected to Etsy yet. Connect it on starscale.app, then come back.")}</Body></Card></Page>;
  }

  const data = today.data;
  const currencies = Object.keys(data?.revenue ?? {});
  const main = currencies.includes(shop.currency) ? shop.currency : currencies[0] ?? shop.currency;
  const amount = Number(data?.revenue?.[main] ?? 0);
  const others = currencies.filter((item) => item !== main);
  const heroHeight = 330;
  const refresh = () => { void today.refresh(); void orders.refresh(); void tracking.refresh(); };

  return (
    <Page refresh={refresh}>
      <Waiting shop={shop.id} active={focused} />
      <View style={{ height: heroHeight, marginHorizontal: -20, marginTop: -14 }}>
        <Fluid style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }} split={0.3} tints={tints} active={focused} />
        <View style={{ flex: 1, padding: 20, paddingTop: 34, justifyContent: "space-between" }} pointerEvents="box-none">
          <View>
            <Text style={{ color: "#fff", fontFamily: font.serif, fontSize: 26 }}>{t("Sales today")}</Text>
            <Text style={{ color: "rgba(255,255,255,.75)", fontFamily: font.medium, fontSize: 12, letterSpacing: 1.4, textTransform: "uppercase" }}>{day(locale, new Date())}</Text>
          </View>
          {today.error && !data ? (
            <Text style={{ color: "#fff", fontFamily: font.bold, fontSize: 16 }}>{today.error.status === 0 ? t("No connection.") : today.error.message}</Text>
          ) : (
            <View>
              <Text adjustsFontSizeToFit numberOfLines={1} style={{ color: "#fff", fontFamily: font.bold, fontSize: 72, letterSpacing: -3, lineHeight: 78 }}>{data ? money(locale, amount, main) : "—"}</Text>
              <Text style={{ color: "rgba(255,255,255,.85)", fontFamily: font.medium, fontSize: 14 }}>
                {data ? `${t("{count} orders", { count: data.orders ?? 0 })} · ${t("{count} items", { count: data.items ?? 0 })}` : t("Loading…")}
                {others.map((item) => `  ·  ${money(locale, Number(data?.revenue?.[item] ?? 0), item)}`).join("")}
              </Text>
            </View>
          )}
          <View style={{ flexDirection: "row", height: heroHeight * 0.3 - 20, marginHorizontal: -20 }}>
            {[
              { n: data?.orders, label: t("Orders") },
              { n: data?.to_ship, label: t("To ship") },
              { n: tracking.data ? tracking.data.tracking_ready : undefined, label: t("Tracking ready") },
            ].map((item, index) => (
              <View key={index} style={{ flex: 1, paddingHorizontal: 16, justifyContent: "center" }}>
                <Text style={{ color: "#fff", fontFamily: font.bold, fontSize: 30, letterSpacing: -1 }}>{item.n === undefined ? "—" : item.n === null ? "–" : item.n}</Text>
                <Text style={{ color: "rgba(255,255,255,.9)", fontFamily: font.medium, fontSize: 11, letterSpacing: 1.1, textTransform: "uppercase" }} numberOfLines={1}>{item.label}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>

      <Card>
        <Label>{t("Today, hour by hour")}</Label>
        {data ? <Curve sales={data.sales ?? []} width={width - 76} color={colors.blue} muted={colors.muted} /> : <Body muted>{t("Loading…")}</Body>}
        {data && !(data.sales?.length) && <Body muted>{t("No order today")}</Body>}
      </Card>

      <Card>
        <Label>{t("Orders to ship")}</Label>
        {orders.error && !orders.data ? <Failure error={orders.error} retry={() => void orders.refresh()} /> : null}
        {orders.data?.orders.length === 0 && <Body muted>{t("Nothing waiting. Every paid order is shipped.")}</Body>}
        {orders.data?.orders.slice(0, 8).map((order) => {
          const late = order.ship_by_days !== null && order.ship_by_days < 0;
          const soon = order.ship_by_days !== null && order.ship_by_days < 2;
          return (
            <View key={order.order_id} style={{ flexDirection: "row", alignItems: "center", gap: 12, borderTopWidth: 1, borderColor: colors.rule, paddingTop: 10 }}>
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={{ color: colors.ink, fontFamily: font.bold, fontSize: 15 }}>{order.items[0]?.title ?? `#${order.order_id}`}</Text>
                <Text style={{ color: colors.muted, fontFamily: font.regular, fontSize: 13 }}>#{order.order_id} · {order.items.reduce((sum, item) => sum + item.quantity, 0)}× · {order.currency ? money(locale, Number(order.total), order.currency) : order.total}</Text>
              </View>
              {order.ship_by_days !== null && (
                <Text style={{ color: late ? colors.danger : soon ? colors.warn : colors.muted, fontFamily: font.bold, fontSize: 13 }}>
                  {late ? t("Late") : order.ship_by_days < 1 ? t("Today") : t("{count} d", { count: Math.ceil(order.ship_by_days) })}
                </Text>
              )}
            </View>
          );
        })}
      </Card>

    </Page>
  );
}
