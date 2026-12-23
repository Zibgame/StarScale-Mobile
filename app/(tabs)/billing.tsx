import { Text, View } from "react-native";
import { Fluid } from "@/components/Fluid";
import { useRun } from "@/components/stage";
import { Body, Bones, Failure, Head, Line, Page, Title } from "@/components/ui";
import { count } from "@/lib/i18n";
import { font, usePrefs } from "@/lib/prefs";
import { useData } from "@/lib/useData";
import { useIsFocused } from "expo-router";

type Billing = { balance: number | null; plan: { name: string; credits: number; every: "month" | "year"; until: string | null; cancelled: boolean; gift: boolean } | null; history: { at: string; kind: string; delta: number }[] };

/** What is left and where it went. Nothing is sold in the app. */
export default function BillingPage() {
  const { t, colors, locale } = usePrefs();
  const focused = useIsFocused(), state = useData<Billing>("/api/mobile/v1/billing", focused ? 60_000 : 0), data = state.data, run = useRun(data?.balance ?? 0), plan = data?.plan;
  const day = (at: string) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" }).format(new Date(at));
  const words = (kind: string, delta: number) => (/refund/.test(kind) ? t("Given back") : /plan|sub|grant|gift|promo|welcome/.test(kind) ? t("Credits of the plan") : delta > 0 ? t("Credits added") : t("Used"));
  return (
    <Page refresh={state.refresh}>
      <Title>{t("Credits and plan")}</Title>
      {!data && (state.error ? <Failure error={state.error} retry={() => void state.refresh()} /> : <Bones />)}
      {data && <>
        <View style={{ minHeight: 210, justifyContent: "flex-end", padding: 20, overflow: "hidden", backgroundColor: "#1B3FE0" }}>
          <Fluid active={focused} style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }} />
          <Text adjustsFontSizeToFit numberOfLines={1} style={{ color: "#FFFFFF", fontFamily: font.bold, fontSize: 68, lineHeight: 78, letterSpacing: -3, fontVariant: ["tabular-nums"] }}>{data.balance === null ? "∞" : count(locale, Math.round(run))}</Text>
          <Text style={{ color: "#FFFFFF", fontFamily: font.serif, fontSize: 26, lineHeight: 32 }}>{data.balance === null ? t("This account does not pay for credits.") : t("credits left")}</Text>
        </View>
        {plan && <View><Line first title={plan.name} text={plan.until ? (plan.cancelled || plan.gift ? t("Until {date}", { date: day(plan.until) }) : t("Renews on {date}", { date: day(plan.until) })) : null} value={`${t("{count} credits", { count: count(locale, plan.credits) })} / ${t("month")}`} /></View>}
        <Head>{t("Latest movements")}</Head>
        {data.history.length ? <View>{data.history.map((one, index) => <Line key={index} first={!index} title={words(one.kind, one.delta)} text={new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(one.at))} value={`${one.delta > 0 ? "+" : ""}${count(locale, one.delta)}`} tone={one.delta > 0 ? colors.ok : colors.ink} />)}</View> : <Body muted>{t("Nothing yet.")}</Body>}
        <Body muted>{t("Plans and credits are managed on starscale.app.")}</Body>
      </>}
    </Page>
  );
}
