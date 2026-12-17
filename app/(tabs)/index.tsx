import { useIsFocused } from "expo-router";
import { useRouter } from "expo-router";
import { useMemo } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { Fluid, type Tint } from "@/components/Fluid";
import { Body, Button, Card, Failure, Label, Page } from "@/components/ui";
import { day, money } from "@/lib/i18n";
import { font, usePrefs } from "@/lib/prefs";
import { useShops } from "@/lib/shops";
import { useData } from "@/lib/useData";

type Today = { shop: string; connected: boolean; orders?: number; items?: number; revenue?: Record<string, string>; to_ship?: number | null; tracking_ready?: number | null; sales?: { at: string; total: string; currency: string | null; items: number }[] };
type Orders = { orders: { order_id: number; total: string; currency: string | null; items: { title: string; quantity: number }[]; ship_by_days: number | null }[] };

const tints: Tint[] = [[0.125, 0.278, 0.992], [0.98, 0.52, 0.06], [0.1, 0.72, 0.42]];

/** Cumulative revenue across the local day, drawn from the day's own orders. */
function Curve({ sales, width, color }: { sales: NonNullable<Today["sales"]>; width: number; color: string }) {
  const height = 110;
  const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
  const points = useMemo(() => {
    const own = sales.map((sale) => ({ at: new Date(sale.at).getTime(), total: Number(sale.total) })).filter((sale) => sale.at >= midnight.getTime()).sort((a, b) => a.at - b.at);
    let sum = 0;
    return own.map((sale) => ({ x: (sale.at - midnight.getTime()) / 86400000, y: (sum += sale.total) }));
  }, [sales]);
  const top = Math.max(1, ...points.map((point) => point.y));
  const px = (x: number) => 4 + x * (width - 8);
  const py = (y: number) => height - 12 - (y / top) * (height - 32);
  const now = (Date.now() - midnight.getTime()) / 86400000;
  const line = [{ x: 0, y: 0 }, ...points, { x: now, y: points.length ? points[points.length - 1]!.y : 0 }];
  const path = line.map((point, index) => `${index ? "L" : "M"}${px(point.x).toFixed(1)} ${py(point.y).toFixed(1)}`).join(" ");
  return (
    <Svg width={width} height={height}>
      <Defs><LinearGradient id="area" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={color} stopOpacity="0.35" /><Stop offset="1" stopColor={color} stopOpacity="0" /></LinearGradient></Defs>
      <Path d={`${path} L${px(now).toFixed(1)} ${height - 12} L${px(0)} ${height - 12} Z`} fill="url(#area)" />
      <Path d={path} stroke={color} strokeWidth={2.5} fill="none" strokeLinejoin="round" />
      {points.map((point, index) => <Circle key={index} cx={px(point.x)} cy={py(point.y)} r={3.5} fill={color} />)}
      <Circle cx={px(now)} cy={py(line[line.length - 1]!.y)} r={5} fill={color} />
    </Svg>
  );
}

export default function Today() {
  const { t, colors, locale } = usePrefs();
  const { shop, loading: shopsLoading, error: shopsError, reload } = useShops();
  const router = useRouter();
  const focused = useIsFocused();
  const { width } = useWindowDimensions();
  const key = shop?.connected ? shop.id : null;
  const today = useData<Today>(key ? `/api/mobile/v1/today?shop=${key}` : null, focused ? 60_000 : 0);
  const orders = useData<Orders>(key ? `/api/mobile/v1/orders?shop=${key}` : null, focused ? 120_000 : 0);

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
  const refresh = () => { void today.refresh(); void orders.refresh(); };

  return (
    <Page refresh={refresh}>
      <View style={{ height: heroHeight, marginHorizontal: -20, marginTop: -14 }}>
        <Fluid style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }} split={0.3} tints={tints} active={focused} />
        <View style={{ flex: 1, padding: 20, justifyContent: "space-between" }} pointerEvents="box-none">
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
              { n: data?.tracking_ready, label: t("Tracking ready") },
            ].map((item, index) => (
              <Pressable key={index} onPress={() => index === 2 && router.push("/tool/sheets")} style={{ flex: 1, paddingHorizontal: 16, justifyContent: "center" }}>
                <Text style={{ color: "#fff", fontFamily: font.bold, fontSize: 30, letterSpacing: -1 }}>{item.n === undefined ? "—" : item.n === null ? "–" : item.n}</Text>
                <Text style={{ color: "rgba(255,255,255,.9)", fontFamily: font.medium, fontSize: 11, letterSpacing: 1.1, textTransform: "uppercase" }} numberOfLines={1}>{item.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>

      <Card>
        <Label>{t("Today, hour by hour")}</Label>
        {data ? <Curve sales={data.sales ?? []} width={width - 76} color={colors.blue} /> : <Body muted>{t("Loading…")}</Body>}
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

      {data?.tracking_ready ? (
        <Card style={{ borderColor: colors.ok }}>
          <Label>{t("Tracking ready")}</Label>
          <Text style={{ color: colors.ink, fontFamily: font.bold, fontSize: 22, letterSpacing: -0.6 }}>{t("{count} tracking numbers ready to send", { count: data.tracking_ready })}</Text>
          <Button label={t("Review and send")} onPress={() => router.push("/tool/sheets")} />
        </Card>
      ) : null}
    </Page>
  );
}
