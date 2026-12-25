// The money of a shop, alive: one big figure, its curve, and the figures under it. Touch a figure to see its curve; slide a finger on the curve
// to read each point. The first screen and Insights show the same thing from the same place.
import { useEffect, useMemo, useRef, useState } from "react";
import { Text, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, FadeInUp, FadeOutUp, LinearTransition, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { Chart, Spark, type Point } from "@/components/chart";
import { Icon } from "@/components/icons";
import { Tap } from "@/components/ui";
import { bigMoney, count, money, percent } from "@/lib/i18n";
import { font, usePrefs } from "@/lib/prefs";
import type { Shop } from "@/lib/shops";
import { useData } from "@/lib/useData";

export const ranges = ["today", "7d", "30d", "90d", "120d", "all"] as const;
export type Range = (typeof ranges)[number];
export type Metric = "revenue" | "orders" | "net" | "average";
export type Today = { shop: string; connected: boolean; orders?: number; items?: number; revenue?: Record<string, string>; to_ship?: number | null; sales?: { at: string; total: string; currency: string | null; items: number }[];
  /** Null while it is counted. `steps`: what moved it, in order; `missing`: products sold without a cost; `paid`: sales Etsy has already paid in. */ profit?: { net: number; steps: { at: string; net: number }[]; missing: number; paid: number } | null };
type Three = { orders: number; revenue: number; net: number | null };
export type Insights = {
  shop: string; connected: boolean; range: Range; currency: string; updating: boolean; toShip: { count: number; late: number };
  totals: { orders: number; items: number; revenue: number; net: number; fees: number; ads: number; taxes: number; refunds: number; cogs: number; other: number; average: number };
  changes: { orders: number | null; revenue: number | null; net: number | null } | null; series: ({ at: string } & Three)[]; before: Three[] | null;
  products: { listing: number; title: string; units: number; revenue: number }[]; places: { country: string; name?: string; orders: number; revenue: number }[]; missing: number;
  month: { day: number; days: number; revenue: number; forecast?: { revenue: { mid: number; low: number; high: number } | null; profit: { mid: number; low: number; high: number } | null }; net?: { done: number; mid: number } | null } | null;
  expenses: { id: string; name: string; category: string; amount: number; every: "month" | "once"; starts: string; ends: string | null }[];
};
export const todayPath = (shop: string) => `/api/mobile/v1/today?shop=${shop}&tz=${encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone)}`;

/** Everything the figures need, for one shop. Until something was chosen, a day without a sale yet shows the week instead of an empty curve. */
export function useMoney(shop: Shop, active: boolean, start: Range = "today", first: Metric = "revenue") {
  const [asked, setRange] = useState<Range | null>(null), [metric, setMetric] = useState<Metric>(first);
  const today = useData<Today>(todayPath(shop.id), active ? 60_000 : 0);
  const { locale, open } = usePrefs(), all = open.includes("insights");
  // Without Insights only the day can be read.
  const range = !all ? "today" : asked ?? (start === "today" && today.data?.connected && !today.data.orders ? "7d" : start);
  const period = useData<Insights>(range === "today" ? null : `/api/mobile/v1/insights?shop=${shop.id}&range=${range}&lang=${locale}`, active ? 180_000 : 0);
  return { shop, range, setRange, metric: !all && metric === "net" ? ("revenue" as const) : metric, setMetric, /** Profit and longer periods can be read. */ all, today, period, refresh: () => Promise.all([today.refresh(), period.refresh()]) };
}
export type Money = ReturnType<typeof useMoney>;

/** A figure that runs up to its value. */
export function useRun(target: number, restart = 0) {
  const { motion } = usePrefs();
  const [shown, setShown] = useState(0), from = useRef(0), turn = useRef(restart);
  useEffect(() => {
    if (turn.current !== restart) { from.current = 0; turn.current = restart; }
    if (motion === "off" || from.current === target) { from.current = target; setShown(target); return; }
    const first = from.current, began = Date.now(), long = motion === "calm" ? 450 : 850;
    let frame = 0;
    const step = () => {
      const part = Math.min(1, (Date.now() - began) / long), value = first + (target - first) * (1 - (1 - part) ** 4);
      from.current = value; setShown(value);
      if (part < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, restart, motion]);
  return shown;
}

export function Delta({ value, dark }: { value: number | null | undefined; dark?: boolean }) {
  const { colors, locale, t } = usePrefs();
  if (value === null || value === undefined || !Number.isFinite(value)) return null;
  const tone = value === 0 ? colors.muted : value > 0 ? (dark ? "#5BE7A9" : colors.ok) : dark ? "#FF9B92" : colors.danger;
  return <Text accessibilityLabel={`${percent(locale, value)} ${t("compared with the period before")}`} style={{ color: tone, fontFamily: font.bold, fontSize: 14, fontVariant: ["tabular-nums"] }}>{value > 0 ? "▲ " : value < 0 ? "▼ " : ""}{percent(locale, value).replace(/^[+\-−]/, "")}</Text>;
}

/** One moment of the curve: the chosen figure, and always the sales and the profit of that same moment. */
type Moment = Point & { revenue: number; net: number | null };

/** What the chosen range and figure come to: one total, its points, its change. */
function useReading({ shop, range, metric, today, period }: Money) {
  const { locale, t } = usePrefs();
  return useMemo(() => {
    const inMoney = metric !== "orders";
    if (range === "today") {
      const data = today.data; if (!data) return null;
      const found = Object.keys(data.revenue ?? {}), currency = found.includes(shop.currency) ? shop.currency : found[0] ?? shop.currency, sales = (data.sales ?? []).filter((sale) => (sale.currency ?? currency) === currency);
      const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
      const now = Math.max(1, Math.min(24, (Date.now() - midnight.getTime()) / 3_600_000)), steps = Math.max(1, Math.ceil(now)), revenue = Number(data.revenue?.[currency] ?? 0), orders = data.orders ?? 0;
      // The day builds up hour after hour, up to now. The profit too, as Insights counts it; without it, no figure is made up.
      const profit = data.profit ?? null, earned = (hour: number) => (profit ? profit.steps.reduce((all, step) => (new Date(step.at).getTime() < midnight.getTime() + hour * 3_600_000 ? all + step.net : all), 0) : null);
      const until = (hour: number) => sales.filter((sale) => new Date(sale.at).getTime() < midnight.getTime() + hour * 3_600_000);
      const sum = (list: typeof sales) => list.reduce((all, sale) => all + Number(sale.total), 0), value = (list: typeof sales) => (metric === "orders" ? list.length : metric === "average" ? (list.length ? sum(list) / list.length : 0) : sum(list));
      const hour = (at: number) => new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(new Date(midnight.getTime() + at * 3_600_000));
      const points: Moment[] = metric === "net" && !profit ? [] : Array.from({ length: steps + 1 }, (_, index) => { const list = index === steps ? sales : until(index), net = index === steps ? profit?.net ?? null : earned(index); return { label: index === steps ? t("Now") : hour(index), value: metric === "net" ? net ?? 0 : value(list), revenue: sum(list), net }; });
      return { currency, inMoney, total: metric === "net" ? profit?.net ?? null : metric === "orders" ? orders : metric === "average" ? (orders ? revenue / orders : 0) : revenue, change: undefined, points, before: null, end: now / 24, marks: [hour(0), hour(6), hour(12), hour(18), hour(24)], peak: false, missing: profit?.missing ?? 0, figures: { revenue, orders, net: profit?.net ?? null, average: orders ? revenue / orders : 0 }, sparks: null, changes: null };
    }
    const data = period.data; if (!data?.series) return null;
    const of = (one: Three) => (metric === "average" ? (one.orders ? one.revenue / one.orders : 0) : one[metric] ?? 0);
    const short = (at: string, year = false) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC", ...(year ? { year: "2-digit" } : {}) }).format(new Date(at)), long = (at: string) => new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(at));
    // A long period is read week by week.
    const group = <T extends Three>(list: T[]) => { if (list.length <= 130) return list; const out: T[] = []; for (let at = 0; at < list.length; at += 7) { const part = list.slice(at, at + 7); out.push({ ...part[0]!, orders: part.reduce((n, one) => n + one.orders, 0), revenue: part.reduce((n, one) => n + one.revenue, 0), net: part.reduce((n, one) => n + (one.net ?? 0), 0) }); } return out; };
    let series = group(data.series);
    if (range === "all") { const first = series.findIndex((one) => one.orders > 0); if (first > 0) series = series.slice(first); }
    const weekly = data.series.length > 130, picks = series.length < 5 ? series.map((_, index) => index) : [0, 1, 2, 3].map((part) => Math.round((part / 3) * (series.length - 1)));
    return {
      currency: data.currency, inMoney, total: data.totals[metric] as number | null, missing: data.missing, change: metric === "average" ? undefined : data.changes?.[metric], points: series.map((one) => ({ label: weekly ? t("Week of {date}", { date: short(one.at, true) }) : long(one.at), value: of(one), revenue: one.revenue, net: one.net }) as Moment), before: data.before && data.before.length === data.series.length ? group(data.before).map(of) : null,
      end: 1, marks: picks.map((index) => short(series[index]!.at)), peak: true, figures: { revenue: data.totals.revenue, orders: data.totals.orders, net: data.totals.net, average: data.totals.average },
      sparks: { revenue: series.map((one) => one.revenue), orders: series.map((one) => one.orders), net: series.map((one) => one.net ?? 0), average: series.map((one) => (one.orders ? one.revenue / one.orders : 0)) }, changes: data.changes,
    };
  }, [shop, range, metric, today.data, period.data, locale, t]);
}

export const NIGHT = "#060A1C";
/** The light of each curve: that of its tile, so that a figure keeps its colour wherever it is opened. Sales take the colour chosen in the settings. */
const LIGHTS = { orders: { tone: "#C27A00", lit: "#FFD36B" }, net: { tone: "#0C9A63", lit: "#7BF0BD" }, average: { tone: "#5C6680", lit: "#DDE4F3" } };
export function Stage({ money: at, active, beat = 0, restart = 0, all, onOpen }: { money: Money; active: boolean; /** Goes up when a sale arrives. */ beat?: number; /** Goes up when the page is refreshed. */ restart?: number; /** Every period is offered. */ all?: boolean; onOpen?: () => void }) {
  const { t, locale, settings, buzz, motion } = usePrefs();
  const { width } = useWindowDimensions();
  const fresh = useReading(at), kept = useRef<{ shop: string; reading: NonNullable<typeof fresh> } | null>(null);
  if (fresh) kept.current = { shop: at.shop.id, reading: fresh };
  // While the next period is read, the last one stays: the curve then flows from one to the other.
  const reading = fresh ?? (kept.current?.shop === at.shop.id ? kept.current.reading : null);
  const [index, setIndex] = useState<number | null>(null), [seen, setSeen] = useState(false);
  const covered = settings.hideAmounts && !seen, point = index === null ? null : reading?.points[index] ?? null;
  const run = useRun(reading?.total ?? 0, restart);
  const write = (value: number | null, exact = false, inMoney = reading?.inMoney) => !reading || value === null ? "—" : !inMoney ? count(locale, Math.round(value)) : covered ? "• • •" : (exact ? money : bigMoney)(locale, value, reading.currency);
  const names: Record<Metric, string> = { revenue: t("Sales"), orders: t("Orders"), net: t("Net profit"), average: t("Average order") };
  const words: Record<Range, string> = { today: t("Today"), "7d": t("7 days"), "30d": t("30 days"), "90d": t("90 days"), "120d": t("120 days"), all: t("Everything") };
  const days: Record<Metric, string> = { revenue: t("Sales today"), orders: t("Orders today"), net: t("Net profit today"), average: t("Average order") };
  // Beside the figure under the finger: the sales, the profit, or both.
  const beside = (one: Moment) => [at.metric === "revenue" ? null : `${t("Sales")} ${write(one.revenue, true, true)}`, at.metric === "net" || !at.all ? null : `${t("Net profit")} ${write(one.net, true, true)}`].filter(Boolean).join(" · ");
  const today = at.today.data, sold = reading?.figures.orders ?? 0, paid = today?.profit?.paid ?? 0;
  const dayLine = !sold && at.metric !== "net" ? t("No order today") : at.metric !== "net" ? `${t("{count} orders", { count: sold })} · ${t("{count} items", { count: today?.items ?? 0 })}` : !today?.profit ? t("Today’s profit is still being counted.") : paid < sold ? t("{count} of {total} sales counted so far", { count: paid, total: sold }) : t("from {amount} of sales", { amount: write(reading?.figures.revenue ?? 0, false, true) });
  const error = at.range === "today" ? at.today.error : at.period.error, offered = !at.all ? [] : all ? ranges : ranges.slice(0, 4);
  const best = reading?.points.reduce((most, one) => Math.max(most, one.value), 0) ?? 0;
  const glow = at.metric !== "revenue" ? LIGHTS[at.metric] : settings.accent === "sky" ? { tone: "#2E7BFF", lit: "#A9D8FF" } : settings.accent === "night" ? { tone: "#1B36D6", lit: "#6F8DFF" } : settings.accent === "ink" ? { tone: "#6B7285", lit: "#F3F1EB" } : { tone: "#2047FD", lit: "#71B9FF" };
  return (
    <View style={{ marginHorizontal: -20, backgroundColor: NIGHT, overflow: "hidden" }}>
      <Svg style={{ position: "absolute" }} width={width} height="100%"><Defs><LinearGradient id="sky" x1="1" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={glow.tone} stopOpacity={0.62} /><Stop offset="0.5" stopColor={glow.tone} stopOpacity={0.12} /><Stop offset="1" stopColor={NIGHT} stopOpacity={0} /></LinearGradient></Defs><Rect width={width} height="100%" fill="url(#sky)" /></Svg>
      <Tap sink={0.99} disabled={!settings.hideAmounts && !onOpen} onPress={() => { if (settings.hideAmounts) { buzz("tick"); setSeen(!seen); } else onOpen?.(); }} style={{ paddingHorizontal: 20, paddingTop: 22 }} label={`${names[at.metric]}, ${words[at.range]}: ${reading ? write(reading.total, true) : t("Loading…")}`}>
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
          <Text numberOfLines={1} style={{ flex: 1, color: "#FFFFFF", fontFamily: font.serif, fontSize: 27, lineHeight: 33 }}>{point ? point.label : at.range === "today" ? days[at.metric] : `${names[at.metric]}, ${words[at.range].charAt(0).toLocaleLowerCase(locale)}${words[at.range].slice(1)}`}</Text>
          {onOpen && !point ? <Icon name="next" color="rgba(255,255,255,.7)" size={20} /> : null}
        </View>
        <Text adjustsFontSizeToFit numberOfLines={1} style={{ color: "#FFFFFF", fontFamily: font.bold, fontSize: 66, letterSpacing: -3, lineHeight: 78, fontVariant: ["tabular-nums"] }}>{write(point ? point.value : reading?.total === null ? null : run, Boolean(point))}</Text>
        <View style={{ minHeight: 22, flexDirection: "row", alignItems: "center", gap: 10 }}>
          {!point && <Delta dark value={reading?.change} />}
          <Text numberOfLines={1} style={{ flexShrink: 1, color: "rgba(255,255,255,.76)", fontFamily: font.medium, fontSize: 15 }}>
            {error && !fresh ? (error.status === 0 ? t("No connection.") : error.message) : !fresh ? t("Loading…") : point ? beside(point) : at.range === "today" ? dayLine : reading?.change === undefined || reading.change === null ? "" : t("compared with the period before")}
          </Text>
        </View>
        {at.metric === "net" && (reading?.missing ?? 0) > 0 && <Text style={{ color: LIGHTS.orders.lit, fontFamily: font.medium, fontSize: 14, lineHeight: 19, paddingTop: 6 }}>{t("{count} products have no cost yet: the profit shown is too high. Add the costs on starscale.app.", { count: reading!.missing })}</Text>}
      </Tap>
      <Chart points={reading?.points ?? []} before={reading?.before} end={reading?.end ?? 1} width={width} height={212} tone={glow.tone} lit={glow.lit} active={active} marks={reading?.marks ?? [" "]} beat={beat}
        peak={reading?.peak && best > 0 && !covered ? (reading.inMoney ? bigMoney(locale, best, reading.currency) : count(locale, best)) : undefined} onPoint={setIndex} name={`${names[at.metric]}, ${words[at.range]}`} />
      <View style={{ flexDirection: "row", paddingHorizontal: 12, paddingTop: 8, paddingBottom: 12, minHeight: 12 }}>
        {offered.map((one) => (
          <Tap key={one} role="tab" state={{ selected: at.range === one }} onPress={() => { buzz("tick"); at.setRange(one); }} style={{ flex: 1, minHeight: 46, alignItems: "center", justifyContent: "center" }}>
            {at.range === one && <Animated.View entering={motion === "off" ? undefined : FadeIn.duration(180)} style={{ position: "absolute", left: 3, right: 3, top: 3, bottom: 3, backgroundColor: "#F3F1EB" }} />}
            <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: at.range === one ? "#111318" : "rgba(255,255,255,.82)", fontFamily: font.bold, fontSize: 14 }}>{all ? { today: t("{count} d", { count: 1 }), "7d": t("{count} d", { count: 7 }), "30d": t("{count} d", { count: 30 }), "90d": t("{count} d", { count: 90 }), "120d": t("{count} d", { count: 120 }), all: t("All") }[one] : words[one]}</Text>
          </Tap>
        ))}
      </View>
    </View>
  );
}

/** The figures of the period. Each one shows its own curve above when it is touched. */
export function Figures({ money: at, extra = [] }: { money: Money; /** Figures that lead to a page. */ extra?: { key: string; label: string; value: number | null | undefined; tone?: string; onPress: () => void }[] }) {
  const { t, colors, locale, gap, settings, buzz } = usePrefs();
  const { width } = useWindowDimensions();
  const reading = useReading(at), wide = Math.floor((width - 42) / 2);
  const cells = ([["revenue", t("Sales"), colors.blue], ["orders", t("Orders"), colors.warn], ["net", t("Net profit"), colors.ok], ["average", t("Average order"), colors.muted]] as const).filter(([key]) => key !== "net" || at.all);
  const box = (index: number) => ({ width: index % 2 ? width - 42 - wide : wide, padding: gap(16), minHeight: gap(104), borderColor: colors.rule, borderBottomWidth: 1, borderLeftWidth: index % 2 ? 1 : 0 });
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", borderWidth: 1, borderBottomWidth: 0, borderColor: colors.rule, backgroundColor: colors.card }}>
      {[...cells.map(([key, label, tone]) => ({ key, label, tone, metric: key as Metric | null, value: reading?.figures[key] ?? null, onPress: () => { buzz("tick"); at.setMetric(key); } })), ...extra.map((one) => ({ ...one, tone: one.tone ?? colors.ink, metric: null as Metric | null }))].map((cell, index, list) => {
        const on = cell.metric !== null && at.metric === cell.metric, change = cell.metric && cell.metric !== "average" ? reading?.changes?.[cell.metric] : undefined;
        const text = cell.value === undefined ? "—" : cell.value === null ? "–" : cell.metric && cell.metric !== "orders" ? (settings.hideAmounts ? "• • •" : bigMoney(locale, cell.value, reading?.currency ?? at.shop.currency)) : count(locale, cell.value);
        return (
          <Tap key={cell.key} sink={0.985} onPress={cell.onPress} state={{ selected: on }} label={`${cell.label}: ${text}`} style={[box(index), list.length % 2 && index === list.length - 1 ? { width: width - 42 } : null, on ? { backgroundColor: colors.bg } : null]}>
            {on && <View style={{ position: "absolute", left: 0, right: 0, top: -1, height: 3, backgroundColor: cell.tone }} />}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{ flex: 1, color: colors.muted, fontFamily: font.medium, fontSize: 14 }}>{cell.label}</Text>
              {cell.metric === null ? <Icon name="next" color={colors.muted} size={15} /> : <Delta value={change} />}
            </View>
            <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: cell.metric === null ? cell.tone : colors.ink, fontFamily: font.bold, fontSize: 25, lineHeight: 33, letterSpacing: -0.9, fontVariant: ["tabular-nums"] }}>{text}</Text>
            {cell.metric && reading?.sparks && <Spark values={reading.sparks[cell.metric]} color={cell.tone} width={wide - gap(32)} />}
          </Tap>
        );
      })}
    </View>
  );
}

/** Where the month should end, from the days already sold: its sales, or its profit when that is the curve above. */
export function MonthCard({ data, currency, profit }: { data: NonNullable<Insights["month"]>; currency: string; profit?: boolean }) {
  const { t, colors, locale, gap, settings, motion } = usePrefs();
  const net = profit ? data.net ?? null : null, done = net ? net.done : data.revenue, goal = net ? net.mid : data.forecast?.revenue?.mid ?? null, part = goal && goal > 0 ? Math.min(1, Math.max(0, done / goal)) : net ? 0 : data.day / data.days, grow = useSharedValue(0), run = useRun(goal ?? done);
  useEffect(() => { grow.value = withTiming(part, { duration: motion === "off" ? 0 : 900 }); }, [part, motion, grow]);
  const bar = useAnimatedStyle(() => ({ width: `${grow.value * 100}%` as const }));
  const write = (value: number) => (settings.hideAmounts ? "• • •" : bigMoney(locale, value, currency));
  return (
    <View style={{ backgroundColor: colors.card, borderWidth: 1, borderColor: colors.rule, padding: gap(18), gap: gap(10) }}>
      <Text style={{ color: colors.muted, fontFamily: font.medium, fontSize: 14 }}>{net ? t("This month’s net profit should end near") : goal ? t("This month should end near") : t("This month")}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: colors.ink, fontFamily: font.bold, fontSize: 38, lineHeight: 46, letterSpacing: -1.5, fontVariant: ["tabular-nums"] }}>{write(run)}</Text>
      <View style={{ height: 10, backgroundColor: colors.rule }}><Animated.View style={[{ height: 10, backgroundColor: net ? colors.ok : colors.blue }, bar]} /><View style={{ position: "absolute", left: `${(data.day / data.days) * 100}%`, top: -4, width: 2, height: 18, backgroundColor: colors.ink }} /></View>
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
        <Text style={{ flexShrink: 1, color: colors.ink, fontFamily: font.medium, fontSize: 15 }}>{t("{amount} so far", { amount: write(done) })}</Text>
        <Text style={{ color: colors.muted, fontFamily: font.medium, fontSize: 15 }}>{t("Day {now} of {total}", { now: data.day, total: data.days })}</Text>
      </View>
    </View>
  );
}

/** Bars from the strongest down. */
export function Ranking({ rows }: { rows: { key: string; name: string; value: number; text: string; side?: string }[] }) {
  const { colors, gap } = usePrefs();
  const top = Math.max(1, ...rows.map((row) => row.value));
  return <View style={{ gap: gap(14) }}>{rows.map((row) => (
    <View key={row.key} accessible accessibilityLabel={`${row.name}: ${row.text}`} style={{ gap: 6 }}>
      <View style={{ flexDirection: "row", gap: 12 }}><Text numberOfLines={1} style={{ flex: 1, color: colors.ink, fontFamily: font.medium, fontSize: 15 }}>{row.name}</Text>{row.side ? <Text style={{ color: colors.muted, fontFamily: font.regular, fontSize: 14 }}>{row.side}</Text> : null}<Text style={{ color: colors.ink, fontFamily: font.bold, fontSize: 15, fontVariant: ["tabular-nums"] }}>{row.text}</Text></View>
      <Animated.View layout={LinearTransition.duration(300)} style={{ height: 6, width: `${Math.max(2, (row.value / top) * 100)}%`, backgroundColor: colors.blue }} />
    </View>
  ))}</View>;
}

/** Drops in when a sale arrives while the app is open. */
export function Cheer({ text }: { text: string | null }) {
  const { motion } = usePrefs();
  return text ? <Animated.View key={text} pointerEvents="none" entering={motion === "off" ? undefined : FadeInUp.springify().damping(14)} exiting={FadeOutUp} accessibilityLiveRegion="polite" style={{ position: "absolute", zIndex: 5, top: 14, right: 0, backgroundColor: "#F3F1EB", paddingHorizontal: 14, paddingVertical: 9 }}><Text style={{ color: "#111318", fontFamily: font.bold, fontSize: 17 }}>{text}</Text></Animated.View> : null;
}
