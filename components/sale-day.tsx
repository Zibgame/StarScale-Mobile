import { useState } from "react";
import { Text, View } from "react-native";
import { Body, Choice, Confirm, Problem, Row } from "@/components/ui";
import type { ApiError } from "@/lib/api";
import { font, usePrefs } from "@/lib/prefs";

const days = ["Today", "Tomorrow", "The day after"] as const;

/** The day a draft goes on sale, in one touch: the hour stays the best one of that day. A first date says the fee of Etsy before; moving it does not ask again. */
export function SaleDay({ at, fee, shop, disabled, onPick }: { /** When it goes on sale, if it is already set. */ at: string | null; fee: string; shop: string; disabled?: boolean; onPick: (body: { action: "schedule_day"; days: number; zone: string }) => Promise<void> }) {
  const { t, colors, locale } = usePrefs();
  const [asked, setAsked] = useState<number | null>(null), [busy, setBusy] = useState(false), [problem, setProblem] = useState<ApiError | null>(null);
  const start = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const now = at ? Math.round((start(new Date(at)) - start(new Date())) / 86_400_000) : null;
  async function pick(day: number) {
    if (busy) return;
    setBusy(true); setProblem(null);
    try { await onPick({ action: "schedule_day", days: day, zone: Intl.DateTimeFormat().resolvedOptions().timeZone }); } catch (failure) { setProblem(failure as ApiError); }
    setAsked(null); setBusy(false);
  }
  return (
    <View style={{ gap: 10, opacity: busy || disabled ? 0.5 : 1 }} pointerEvents={busy || disabled ? "none" : "auto"}>
      <Text style={{ color: colors.ink, fontFamily: font.bold, fontSize: 17, lineHeight: 23 }}>{at ? t("Goes on sale by itself on {date}.", { date: new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(at)) }) : t("Put it on sale at the best time")}</Text>
      <Row>{days.map((name, day) => <Choice key={name} label={t(name)} on={now === day} onPress={() => (at ? void pick(day) : setAsked(day))} />)}</Row>
      <Body muted>{t("You choose the day, StarScale the best time.")}</Body>
      <Problem error={problem} />
      <Confirm visible={asked !== null} title={t("Put it on sale by itself?")} text={`${asked === null ? "" : t(days[asked]!)}, ${t("at the best time of the day.")} ${t("Etsy charges ${amount} to {shop} when it goes on sale.", { amount: fee, shop })}`} action={t("Schedule")} onCancel={() => setAsked(null)} onConfirm={() => pick(asked!)} />
    </View>
  );
}
