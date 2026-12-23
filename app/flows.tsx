import { useIsFocused, useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { flowsPath, Picture, type FlowRow, type FlowState, type OtherRun } from "@/components/flows";
import { Body, Button, Failure, Page, Title } from "@/components/ui";
import { font, usePrefs } from "@/lib/prefs";
import { useShops } from "@/lib/shops";
import { useData } from "@/lib/useData";

const order: FlowState[] = ["asking", "running", "failed", "done", "cancelled"];

/** The runs of the active shop, then those of the other shops of the account: what waits for an answer first. */
export default function Flows() {
  const { t, colors, locale } = usePrefs();
  const { shop } = useShops();
  const router = useRouter();
  const focused = useIsFocused();
  const state = useData<{ runs: FlowRow[]; others?: OtherRun[] }>(shop ? flowsPath(shop.id) : null, focused ? 15_000 : 0);
  const runs: (FlowRow & { shop?: string; shopName?: string })[] = [...(state.data?.runs ?? []), ...(state.data?.others ?? [])].sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state) || Date.parse(b.created) - Date.parse(a.created));
  const words: Record<FlowState, string> = { asking: t("Waiting for your OK"), running: t("In progress"), failed: t("Stopped"), done: t("Finished"), cancelled: t("Stopped") };
  return (
    <Page standalone refresh={() => void state.refresh()}>
      <Title accent="Flow">Star</Title>
      {state.error && !state.data && <Failure error={state.error} retry={() => void state.refresh()} />}
      {!state.data && !state.error && <Body muted>{t("Loading…")}</Body>}
      {state.data && runs.length === 0 && <Body muted>{t("Nothing here this week.")}</Body>}
      {state.data && runs.length === 0 && <Button label={t("Find a product to start from")} onPress={() => router.push("/ideas")} />}
      {shop && runs.map((run) => (
        <Pressable key={run.id} accessibilityRole="button" onPress={() => router.push({ pathname: "/flow", params: { shop: run.shop ?? shop.id, run: run.id } })} style={{ flexDirection: "row", gap: 14, alignItems: "center", minHeight: 84, backgroundColor: colors.card, borderWidth: run.state === "asking" ? 2 : 1, borderColor: run.state === "asking" ? colors.blue : colors.rule }}>
          {run.image ? <Picture shop={run.shop ?? shop.id} id={run.image} style={{ width: 84, height: 84 }} /> : <View style={{ width: 84, height: 84, backgroundColor: "#2047FD" }} />}
          <View style={{ flex: 1, gap: 2, paddingRight: 14, paddingVertical: 10 }}>
            <Text numberOfLines={1} style={{ color: colors.ink, fontFamily: font.bold, fontSize: 17 }}>{run.name || "StarFlow"}</Text>
            <Text style={{ color: run.state === "asking" ? colors.blue : run.state === "failed" ? colors.danger : colors.muted, fontFamily: font.medium, fontSize: 14 }}>
              {run.state === "done" && run.drafts ? t("To publish · {count}", { count: run.drafts }) : words[run.state]}
            </Text>
            <Text style={{ color: colors.muted, fontFamily: font.regular, fontSize: 12 }}>{new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(run.created))}{run.shopName ? ` · ${run.shopName}` : ""}</Text>
          </View>
        </Pressable>
      ))}
      <Button label={t("Back")} kind="quiet" onPress={() => router.back()} />
    </Page>
  );
}
