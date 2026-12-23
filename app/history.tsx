import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import type { IconName } from "@/components/icons";
import { Button, Empty, Line, Page, Title } from "@/components/ui";
import { clearHistory, readHistory, type Entry } from "@/lib/alerts";
import { usePrefs } from "@/lib/prefs";

const icons: Record<Entry["kind"], IconName> = { sale: "today", tracking: "sheets", flow: "flows", test: "sound", announcement: "bell" };
/** Alerts received on this phone (the bell). */
export default function History() {
  const { t, locale } = usePrefs();
  const router = useRouter();
  const [list, setList] = useState<Entry[] | null>(null);
  useEffect(() => { void readHistory().then(setList); }, []);
  const go = (entry: Entry) => (entry.kind === "flow" ? () => router.push(entry.store && entry.run ? { pathname: "/flow", params: { shop: entry.store, run: entry.run } } : "/flows") : entry.kind === "sale" ? () => router.navigate("/orders") : entry.kind === "tracking" ? () => router.navigate("/sheets") : undefined);
  return (
    <Page standalone>
      <Title>{t("Your alerts")}</Title>
      {list?.length === 0 && <Empty text={t("Nothing yet.")} action={t("Alerts and sounds")} onPress={() => router.push("/alerts")} />}
      <View>{list?.map((entry, index) => <Line key={entry.id} first={!index} icon={icons[entry.kind] ?? "bell"} title={entry.title} text={[entry.body, new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(entry.at)].filter(Boolean).join(" · ")} onPress={go(entry)} />)}</View>
      {list && list.length > 0 && <Button label={t("Clear")} kind="quiet" onPress={async () => { await clearHistory(); setList([]); }} />}
    </Page>
  );
}
