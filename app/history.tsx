import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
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
        <Card key={entry.id}>
          <Label>{new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(entry.at)}</Label>
          <Text style={{ color: colors.ink, fontFamily: font.bold, fontSize: 17 }}>{entry.title}</Text>
          {entry.body ? <Body muted>{entry.body}</Body> : null}
        </Card>
      ))}
      <View style={{ gap: 10 }}>
        {list.length > 0 && <Button label={t("Clear")} kind="quiet" onPress={async () => { await clearHistory(); setList([]); }} />}
        <Button label={t("Close")} onPress={() => router.back()} />
      </View>
    </Page>
  );
}
