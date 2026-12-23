import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Body, Button, Card, Label, Page, Title } from "@/components/ui";
import { clearHistory, readHistory, type Entry } from "@/lib/alerts";
import { font, usePrefs } from "@/lib/prefs";

/** Alerts received on this phone (the bell). */
export default function History() {
  const { t, colors, locale } = usePrefs();
  const router = useRouter();
  const [list, setList] = useState<Entry[]>([]);
  useEffect(() => { void readHistory().then(setList); }, []);
  return (
    <Page standalone>
      <Title accent={t("alerts")}>{t("Your")}</Title>
      {list.length === 0 && <Body muted>{t("Nothing yet.")}</Body>}
      {list.map((entry) => (
        <Pressable key={entry.id} disabled={entry.kind !== "flow"} accessibilityRole={entry.kind === "flow" ? "button" : undefined} onPress={() => { router.back(); router.push(entry.store && entry.run ? { pathname: "/flow", params: { shop: entry.store, run: entry.run } } : "/flows"); }}><Card>
          <Label>{new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(entry.at)}</Label>
          <Text style={{ color: colors.ink, fontFamily: font.bold, fontSize: 17 }}>{entry.title}</Text>
          {entry.body ? <Body muted>{entry.body}</Body> : null}
          {entry.kind === "flow" ? <Text style={{ color: colors.blue, fontFamily: font.bold, fontSize: 15 }}>{t("Open")} ›</Text> : null}
        </Card></Pressable>
      ))}
      <View style={{ gap: 10 }}>
        {list.length > 0 && <Button label={t("Clear")} kind="quiet" onPress={async () => { await clearHistory(); setList([]); }} />}
        <Button label={t("Close")} onPress={() => router.back()} />
      </View>
    </Page>
  );
}
