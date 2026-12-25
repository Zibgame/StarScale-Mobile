import { useIsFocused, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Text, TextInput, View } from "react-native";
import { Figures, MonthCard, Ranking, ranges, Stage, useMoney, type Metric, type Range } from "@/components/stage";
import { Body, Bones, Button, Choice, Confirm, Empty, Failure, Head, Line, Page, Problem, Row, Sheet, Title } from "@/components/ui";
import { api, type ApiError } from "@/lib/api";
import { roundMoney, count, money as exact } from "@/lib/i18n";
import { font, usePrefs } from "@/lib/prefs";
import { useShops, type Shop } from "@/lib/shops";

const CATEGORIES = { software: "Software", advertising: "Advertising", supplies: "Supplies", shipping: "Shipping", services: "Services", other: "Other" } as const;
type Expense = { id: string; name: string; category: string; amount: number; every: "month" | "once"; starts: string; ends: string | null };

export default function InsightsPage() {
  const { t, open } = usePrefs();
  const { shop } = useShops();
  if (!shop) return <Page><Bones /></Page>;
  if (!open.includes("insights")) return <Page><Title>{t("Insights")}</Title><Empty text={t("This page is not open to your account yet.")} /></Page>;
  if (!shop.connected) return <Page><Title>{t("Insights")}</Title><Empty text={t("This shop is not connected to Etsy yet. Connect it on starscale.app, then come back.")} /></Page>;
  return <Money key={shop.id} shop={shop} />;
}

function Money({ shop }: { shop: Shop }) {
  const { t, locale, settings, colors } = usePrefs();
  // Opened from a curve: the same figure and the same period, not the sales again.
  const from = useLocalSearchParams<{ metric?: string; range?: string; at?: string }>(), metric = (["revenue", "orders", "net", "average"] as const).find((one) => one === from.metric), range = ranges.find((one) => one === from.range);
  const focused = useIsFocused(), at = useMoney(shop, focused, range ?? "30d", metric), { setMetric, setRange } = at, data = at.range === "today" ? null : at.period.data;
  const [away, setAway] = useState(false), [turn, setTurn] = useState(0), [adding, setAdding] = useState(false), [leaving, setLeaving] = useState<Expense | null>(null), [problem, setProblem] = useState<ApiError | null>(null);
  useEffect(() => { if (!from.at) return; if (metric) setMetric(metric as Metric); if (range) setRange(range as Range); }, [from.at, metric, range, setMetric, setRange]);
  const currency = data?.currency ?? shop.currency, write = (value: number) => (settings.hideAmounts ? "• • •" : roundMoney(locale, value, currency));
  const totals = data?.totals;
  const flows = totals ? ([["Etsy fees", totals.fees], ["Ads", totals.ads], ["Taxes", totals.taxes], ["Refunds", totals.refunds], ["Product costs", -totals.cogs], ["Expenses", -totals.other]] as const).filter(([, value]) => Math.abs(value) >= 0.01) : [];
  async function remove(how: "stop" | "delete") {
    setProblem(null);
    try { await api("/api/mobile/v1/insights", { body: { shop: shop.id, action: "remove_expense", id: leaving!.id, how } }); } catch (failure) { setProblem(failure as ApiError); }
    setLeaving(null); await at.period.refresh();
  }
  return (
    <Page flush onAway={setAway} refresh={async () => { await at.refresh(); setTurn((value) => value + 1); }}>
      <Stage money={at} active={focused && !away} restart={turn} all />
      <Figures money={at} />
      {data?.updating && <Body muted>{t("Etsy is still being read: the figures will grow.")}</Body>}
      {at.period.error && !data && at.range !== "today" && <Failure error={at.period.error} retry={() => void at.period.refresh()} />}
      {data?.month && <MonthCard data={data.month} currency={currency} profit={at.metric === "net"} />}
      {totals && flows.length > 0 && <>
        <Head>{t("Where the money goes")}</Head>
        <Ranking rows={flows.map(([name, value]) => ({ key: name, name: t(name), value: Math.abs(value), text: write(value), side: totals.revenue ? new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 }).format(Math.abs(value) / totals.revenue) : undefined }))} />
        {(data?.missing ?? 0) > 0 && at.metric !== "net" && <Body style={{ color: colors.warn }}>{t("{count} products have no cost yet: the profit shown is too high. Add the costs on starscale.app.", { count: data!.missing })}</Body>}
      </>}
      {data?.products && data.products.length > 0 && <><Head>{t("Best sellers")}</Head><Ranking rows={data.products.map((one) => ({ key: String(one.listing), name: one.title, value: one.units, text: `${count(locale, one.units)}×`, side: write(one.revenue) }))} /></>}
      {data?.places && data.places.length > 0 && <><Head>{t("Countries")}</Head><Ranking rows={data.places.map((one) => ({ key: one.country, name: one.name ?? one.country, value: one.orders, text: count(locale, one.orders), side: write(one.revenue) }))} /></>}
      {data?.expenses && <>
        <Head side={t("Add")} onSide={() => setAdding(true)}>{t("Expenses outside Etsy")}</Head>
        {data.expenses.length ? <View>{data.expenses.map((one, index) => <Line key={one.id} first={!index} title={one.name} text={`${t(CATEGORIES[one.category as keyof typeof CATEGORIES] ?? "Other")} · ${one.ends ? t("Ended") : one.every === "month" ? t("Every month") : t("Once")}`} value={settings.hideAmounts ? "• • •" : exact(locale, one.amount, currency)} onPress={() => setLeaving(one)} />)}</View> : <Body muted>{t("Software, packaging, services: add them for a true profit.")}</Body>}
        <Problem error={problem} />
      </>}
      <NewExpense visible={adding} shop={shop.id} currency={currency} onClose={() => setAdding(false)} onDone={() => { setAdding(false); void at.period.refresh(); }} />
      <Confirm visible={leaving !== null && leaving.every === "month" && !leaving.ends} title={t("Stop “{name}”?", { name: leaving?.name ?? "" })} text={t("The months already paid stay in your figures.")} action={t("Stop from now on")} onCancel={() => setLeaving(null)} onConfirm={() => remove("stop")} />
      <Confirm danger visible={leaving !== null && (leaving.every === "once" || Boolean(leaving.ends))} title={t("Delete “{name}”?", { name: leaving?.name ?? "" })} text={t("It leaves your figures, past ones included.")} action={t("Delete")} onCancel={() => setLeaving(null)} onConfirm={() => remove("delete")} />
    </Page>
  );
}

function NewExpense({ visible, shop, currency, onClose, onDone }: { visible: boolean; shop: string; currency: string; onClose: () => void; onDone: () => void }) {
  const { t, colors, buzz } = usePrefs();
  const [name, setName] = useState(""), [amount, setAmount] = useState(""), [every, setEvery] = useState<"month" | "once">("month"), [category, setCategory] = useState<keyof typeof CATEGORIES>("software"), [problem, setProblem] = useState<ApiError | null>(null);
  const value = Number(amount.replace(",", ".")), field = { minHeight: 54, borderWidth: 1, borderColor: colors.rule, backgroundColor: colors.bg, paddingHorizontal: 14, color: colors.ink, fontFamily: font.medium, fontSize: 17 } as const;
  async function add() {
    setProblem(null);
    try { await api("/api/mobile/v1/insights", { body: { shop, action: "add_expense", name: name.trim(), amount: value, every, category } }); setName(""); setAmount(""); buzz("done"); onDone(); } catch (failure) { setProblem(failure as ApiError); }
  }
  return (
    <Sheet visible={visible} title={t("New expense")} onClose={onClose}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <TextInput value={name} onChangeText={setName} maxLength={80} accessibilityLabel={t("Name")} placeholder={t("Name")} placeholderTextColor={colors.muted} style={[field, { flex: 1 }]} />
        <View><TextInput value={amount} onChangeText={setAmount} keyboardType="decimal-pad" maxLength={10} accessibilityLabel={t("Amount")} placeholder="0" placeholderTextColor={colors.muted} style={[field, { width: 130, paddingRight: 52, textAlign: "right" }]} /><Text style={{ position: "absolute", right: 12, top: 17, color: colors.muted, fontFamily: font.medium, fontSize: 15 }}>{currency}</Text></View>
      </View>
      <Row><Choice label={t("Every month")} on={every === "month"} onPress={() => setEvery("month")} /><Choice label={t("Once")} on={every === "once"} onPress={() => setEvery("once")} /></Row>
      <Row>{(Object.keys(CATEGORIES) as (keyof typeof CATEGORIES)[]).map((item) => <Choice key={item} label={t(CATEGORIES[item])} on={category === item} onPress={() => setCategory(item)} />)}</Row>
      <Problem error={problem} />
      <Button label={t("Add")} disabled={!name.trim() || !(value > 0)} onPress={add} />
    </Sheet>
  );
}
