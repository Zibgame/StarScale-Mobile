import { useIsFocused, useRouter } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";
import { flowsPath, Picture, type FlowBrief, type FlowRow, type FlowState, type OtherRun } from "@/components/flows";
import { Icon } from "@/components/icons";
import { Bones, Choice, Empty, Failure, Line, Page, Problem, Row, Tap, Title } from "@/components/ui";
import { api, type ApiError } from "@/lib/api";
import { font, usePrefs } from "@/lib/prefs";
import { useShops } from "@/lib/shops";
import { useData } from "@/lib/useData";

const order: FlowState[] = ["asking", "running", "failed", "done", "cancelled"];

/** What runs or waits for an answer, and the flows of the shop to launch. */
export default function Flows() {
  const { t, colors, locale, gap, buzz } = usePrefs();
  const { shop } = useShops();
  const router = useRouter(), focused = useIsFocused();
  const [side, setSide] = useState<"runs" | "flows" | null>(null), [problem, setProblem] = useState<ApiError | null>(null);
  const state = useData<{ runs: FlowRow[]; others?: OtherRun[] }>(shop ? flowsPath(shop.id) : null, focused ? 15_000 : 0), mine = useData<{ flows: FlowBrief[] }>(shop ? `${flowsPath(shop.id)}&flows=1` : null, focused ? 60_000 : 0);
  const runs: (FlowRow & { shop?: string; shopName?: string })[] = [...(state.data?.runs ?? []), ...(state.data?.others ?? [])].sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state) || Date.parse(b.created) - Date.parse(a.created));
  const words: Record<FlowState, string> = { asking: t("Waiting for your OK"), running: t("In progress"), failed: t("Stopped"), done: t("Finished"), cancelled: t("Stopped") };
  const waiting = runs.filter((run) => run.state === "asking").length, shown = side ?? (state.data && !runs.length ? "flows" : "runs");
  const when = (at: string) => new Intl.DateTimeFormat(locale, { weekday: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(at));
  const flows = [...(mine.data?.flows ?? [])].sort((a, b) => Number(b.favourite) - Number(a.favourite));
  async function star(flow: FlowBrief) { buzz("tick"); setProblem(null); try { await api("/api/mobile/v1/flows", { body: { shop: shop!.id, flow: flow.id, action: "favourite", on: !flow.favourite } }); } catch (failure) { setProblem(failure as ApiError); } await mine.refresh(); }
  return (
    <Page refresh={() => Promise.all([state.refresh(), mine.refresh()])}>
      <Title>StarFlow</Title>
      <Row><Choice label={waiting ? `${t("Launches")} · ${waiting}` : t("Launches")} on={shown === "runs"} onPress={() => setSide("runs")} /><Choice label={t("My flows")} on={shown === "flows"} onPress={() => setSide("flows")} /></Row>
      <Problem error={problem} />
      {shown === "runs" && <>
        {!state.data && (state.error ? <Failure error={state.error} retry={() => void state.refresh()} /> : <Bones height={88} />)}
        {state.data && !runs.length && <Empty text={t("Nothing here this week.")} action={t("My flows")} onPress={() => setSide("flows")} />}
        {shop && runs.map((run) => (
          <Tap key={run.id} sink={0.985} onPress={() => router.push({ pathname: "/flow", params: { shop: run.shop ?? shop.id, run: run.id } })} style={{ flexDirection: "row", gap: 14, alignItems: "center", minHeight: gap(92), backgroundColor: colors.card, borderWidth: run.state === "asking" ? 2 : 1, borderColor: run.state === "asking" ? colors.blue : colors.rule }}>
            {run.image ? <Picture shop={run.shop ?? shop.id} id={run.image} style={{ width: gap(90), height: gap(90) }} /> : <View style={{ width: 4, alignSelf: "stretch", backgroundColor: run.state === "failed" ? colors.danger : run.state === "done" ? colors.ok : colors.blue }} />}
            <View style={{ flex: 1, gap: 3, paddingRight: 14, paddingVertical: 10 }}>
              <Text numberOfLines={1} style={{ color: colors.ink, fontFamily: font.bold, fontSize: 17 }}>{run.name || "StarFlow"}</Text>
              <Text style={{ color: run.state === "asking" ? colors.blue : run.state === "failed" ? colors.danger : colors.muted, fontFamily: font.bold, fontSize: 15 }}>{run.state === "done" && run.drafts ? t("To publish · {count}", { count: run.drafts }) : words[run.state]}</Text>
              <Text numberOfLines={1} style={{ color: colors.muted, fontFamily: font.regular, fontSize: 13 }}>{when(run.created)}{run.shopName ? ` · ${run.shopName}` : ""}</Text>
            </View>
          </Tap>
        ))}
      </>}
      {shown === "flows" && <>
        {!mine.data && (mine.error ? <Failure error={mine.error} retry={() => void mine.refresh()} /> : <Bones />)}
        {mine.data && !flows.length && <Empty text={t("No flow yet. Build one on starscale.app: you then launch it from here.")} />}
        <View>{flows.map((flow, index) => (
          <Line key={flow.id} first={!index} title={flow.name || "StarFlow"} text={flow.issue ?? (flow.watch && flow.next ? t("By itself, next {date}", { date: when(flow.next) }) : flow.credits ? t("{count} credits", { count: flow.credits }) : t("Free"))} onPress={() => router.push({ pathname: "/flow-plan", params: { shop: shop!.id, flow: flow.id } })}
            right={<Tap role="checkbox" state={{ checked: flow.favourite }} label={`${t("Favourite")}, ${flow.name}`} onPress={() => void star(flow)} style={{ width: 48, height: 48, alignItems: "center", justifyContent: "center" }}><Icon name="star" color={flow.favourite ? colors.blue : colors.muted} fill={flow.favourite} size={22} /></Tap>} />
        ))}</View>
      </>}
    </Page>
  );
}
