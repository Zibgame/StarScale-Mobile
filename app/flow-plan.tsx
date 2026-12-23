import * as ImagePicker from "expo-image-picker";
import { useIsFocused, useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { ScrollView, Text, TextInput, View } from "react-native";
import { flowsPath, Picture, type FlowField, type FlowPlan } from "@/components/flows";
import { Body, Bones, Button, Choice, Confirm, Failure, Head, Line, Page, Problem, Row, Sheet, Tap } from "@/components/ui";
import { Stepper } from "@/components/when";
import { chime } from "@/lib/alerts";
import { api, type ApiError } from "@/lib/api";
import { count, money } from "@/lib/i18n";
import { font, usePrefs } from "@/lib/prefs";
import { useShops } from "@/lib/shops";
import { useData } from "@/lib/useData";
import { uuid } from "@/lib/uuid";

const PACES = [1, 3, 6, 12, 24] as const;
const fieldNames: Record<string, string> = { q: "Words to search", rule: "Rule", question: "Question", prompt: "Instructions", note: "Message", name: "Name", yes: "Button to go on", no: "Button to stop", is: "Is", score: "Lowest score", many: "How many" };

/** One flow, from top to bottom: launch it, let it work by itself, correct its words. Its blocks are moved on the site. */
export default function FlowPlanPage() {
  const { t, colors, locale, buzz, settings, gap } = usePrefs();
  const params = useLocalSearchParams<{ shop: string; flow: string }>(), router = useRouter(), focused = useIsFocused();
  const { shops } = useShops(), shop = shops.find((one) => one.id === params.shop);
  const state = useData<FlowPlan>(shop ? `${flowsPath(shop.id)}&flow=${params.flow}` : null, focused ? 60_000 : 0), flow = state.data;
  const [problem, setProblem] = useState<ApiError | null>(null), [starting, setStarting] = useState(false), [timing, setTiming] = useState(false), [away, setAway] = useState(false);
  const [writing, setWriting] = useState<{ node: string; field: FlowField; value: string } | null>(null), [naming, setNaming] = useState<string | null>(null);
  const press = useRef(uuid());
  const post = <T,>(body: Record<string, unknown>) => api<T>("/api/mobile/v1/flows", { body: { shop: params.shop, flow: params.flow, ...body } });
  /** Gives true when it went through. */
  async function act(body: Record<string, unknown>) {
    setProblem(null);
    try { await post(body); buzz("done"); await state.refresh(); return true; } catch (failure) { buzz("oops"); setProblem(failure as ApiError); await state.refresh(); return false; }
  }
  async function launch(input: { image?: string; listing?: string } = {}) {
    setProblem(null);
    try {
      const { runs } = await post<{ runs: string[] }>({ action: "launch", id: press.current, agreed: flow!.credits, ...input });
      press.current = uuid(); setStarting(false); buzz("done"); chime(settings, "go");
      if (runs[0]) router.push({ pathname: "/flow", params: { shop: params.shop, run: runs[0] } });
    } catch (failure) { buzz("oops"); setProblem(failure as ApiError); void state.refresh(); }
  }
  const price = flow?.credits ? t("Launch · {count} credits at most", { count: flow.credits }) : t("Launch"), short = flow?.balance != null && flow.credits > flow.balance;
  const go = () => (flow?.start === "idea" ? router.navigate("/ideas") : setStarting(true));
  const when = (at: string) => new Intl.DateTimeFormat(locale, { weekday: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(at));
  const pace = (hours: number) => (hours === 24 ? t("Every day") : hours === 1 ? t("Every hour") : t("Every {count} hours", { count: hours }));
  return (
    <Page standalone about={shop?.name} refresh={state.refresh} footer={flow ? <>
      <Problem error={starting || writing || naming !== null || timing ? null : problem} />
      {short && <Text style={{ color: colors.danger, fontFamily: font.bold, fontSize: 15 }}>{t("Not enough credits. Add some on starscale.app.")}</Text>}
      <Button label={flow.start === "idea" ? t("Choose a product") : price} disabled={Boolean(flow.issue) || short} onPress={go} />
    </> : undefined}>
      {!flow && (state.error ? <Failure error={state.error} retry={() => void state.refresh()} /> : <Bones />)}
      {flow && <>
        <Tap label={`${t("Rename")}: ${flow.name}`} sink={0.99} onPress={() => { setProblem(null); setNaming(flow.name); }}><Text accessibilityRole="header" style={{ color: colors.ink, fontFamily: font.bold, fontSize: 32, lineHeight: 38, letterSpacing: -1.1 }}>{flow.name || "StarFlow"}</Text></Tap>
        {flow.issue && <Body style={{ color: colors.danger }}>{flow.issue} {t("Finish it on starscale.app.")}</Body>}
        {flow.start === "watch" && flow.watches && <Line first title={t("Works by itself")} text={flow.watch ? `${pace(flow.watch.every ?? 24)}${flow.next ? ` · ${when(flow.next)}` : ""}` : flow.note ?? t("Off")} value={flow.watch ? t("On") : undefined} tone={colors.ok} icon="clock" onPress={() => { setProblem(null); setTiming(true); }} />}
        <Head>{t("Steps")}</Head>
        <View>{flow.steps.map((step, index) => (
          <View key={step.id} style={{ flexDirection: "row", marginLeft: Math.min(step.depth, 4) * 20 }}>
            <View style={{ width: 24, alignItems: "center" }}><View style={{ width: 2, flex: 1, backgroundColor: colors.rule }} /><View style={{ position: "absolute", top: gap(20), width: 12, height: 12, backgroundColor: step.type === "ask" ? colors.warn : colors.blue }} /></View>
            <View style={{ flex: 1, paddingVertical: gap(14), paddingLeft: 12, gap: 8 }}>
              {step.way && <Text style={{ color: colors.muted, fontFamily: font.serif, fontSize: 19 }}>{t({ yes: "If yes", no: "If no", each: "For each one" }[step.way])}</Text>}
              <View style={{ flexDirection: "row", gap: 10 }}><Text style={{ flex: 1, color: colors.ink, fontFamily: font.bold, fontSize: 17, lineHeight: 22 }}>{step.name}</Text>{step.credits > 0 && <Text style={{ color: colors.muted, fontFamily: font.medium, fontSize: 14 }}>{t("{count} credits", { count: step.credits })}</Text>}</View>
              {step.fields.map((field) => <Tap key={field.key} label={`${t(fieldNames[field.key] ?? "Text")}: ${field.value}`} onPress={() => { setProblem(null); setWriting({ node: step.id, field, value: String(field.value) }); }} style={{ borderWidth: 1, borderColor: colors.rule, backgroundColor: colors.card, paddingHorizontal: 12, paddingVertical: 10, gap: 2 }}><Text style={{ color: colors.muted, fontFamily: font.medium, fontSize: 13 }}>{t(fieldNames[field.key] ?? "Text")}</Text><Text numberOfLines={2} style={{ color: field.value === "" ? colors.muted : colors.ink, fontFamily: font.regular, fontSize: 16, lineHeight: 21 }}>{field.value === "" ? "—" : field.value}</Text></Tap>)}
            </View>
          </View>
        ))}</View>
        <View style={{ flexDirection: "row", gap: 10 }}><View style={{ flex: 1 }}><Button label={t("Duplicate")} kind="quiet" onPress={async () => { if (await act({ action: "copy", name: `${flow.name} 2`.slice(0, 60) })) router.back(); }} /></View><View style={{ flex: 1 }}><Button label={t("Put away")} kind="quiet" onPress={() => setAway(true)} /></View></View>

        <Starting visible={starting} shop={params.shop} start={flow.start} price={price} problem={problem} onClose={() => { setStarting(false); setProblem(null); }} onLaunch={launch} text={flow.publishes ? t("This flow publishes on Etsy by itself: each listing costs $0.20.") : null} />
        <Timing key={`${timing}`} visible={timing} flow={flow} pace={pace} problem={problem} onClose={() => setTiming(false)} onDone={async (watch) => { if (await act({ action: "schedule", watch })) setTiming(false); }} />
        <Sheet visible={writing !== null} title={writing ? t(fieldNames[writing.field.key] ?? "Text") : ""} onClose={() => setWriting(null)}>
          {writing && (writing.field.from === undefined
            ? <TextInput autoFocus multiline maxLength={writing.field.most} value={writing.value} onChangeText={(value) => setWriting({ ...writing, value })} accessibilityLabel={t(fieldNames[writing.field.key] ?? "Text")} style={{ minHeight: 120, maxHeight: 300, textAlignVertical: "top", borderWidth: 1, borderColor: colors.rule, padding: 14, color: colors.ink, fontFamily: font.regular, fontSize: 17, lineHeight: 24 }} />
            : <Stepper label={t(fieldNames[writing.field.key] ?? "Text")} value={writing.value} onDown={() => setWriting({ ...writing, value: String(Math.max(writing.field.from!, Number(writing.value) - (writing.field.most > 20 ? 5 : 1))) })} onUp={() => setWriting({ ...writing, value: String(Math.min(writing.field.most, Number(writing.value) + (writing.field.most > 20 ? 5 : 1))) })} />)}
          <Problem error={problem} />
          <Button label={t("Save")} onPress={async () => { if (writing && await act({ action: "write", node: writing.node, key: writing.field.key, value: writing.field.from === undefined ? writing.value : Number(writing.value), revision: flow.revision })) setWriting(null); }} />
        </Sheet>
        <Sheet visible={naming !== null} title={t("Rename")} onClose={() => setNaming(null)}>
          <TextInput autoFocus maxLength={60} value={naming ?? ""} onChangeText={setNaming} accessibilityLabel={t("Name")} style={{ minHeight: 56, borderWidth: 1, borderColor: colors.rule, paddingHorizontal: 14, color: colors.ink, fontFamily: font.bold, fontSize: 18 }} />
          <Problem error={problem} />
          <Button label={t("Save")} disabled={!naming?.trim()} onPress={async () => { if (await act({ action: "rename", value: naming!.trim(), revision: flow.revision })) setNaming(null); }} />
        </Sheet>
        <Confirm visible={away} title={t("Put this flow away?")} text={t("It stops working by itself. You find it again on starscale.app, in the flows put away.")} action={t("Put away")} onCancel={() => setAway(false)} onConfirm={async () => { const done = await act({ action: "archive", away: true }); setAway(false); if (done) router.back(); }} />
      </>}
    </Page>
  );
}

/** What the flow starts from, then the price and one button. */
function Starting({ visible, shop, start, price, text, problem, onClose, onLaunch }: { visible: boolean; shop: string; start: string | null; price: string; text: string | null; problem: ApiError | null; onClose: () => void; onLaunch: (input: { image?: string; listing?: string }) => Promise<void> }) {
  const { t, colors, locale } = usePrefs();
  const [image, setImage] = useState<string | null>(null), [listing, setListing] = useState<string | null>(null), [refused, setRefused] = useState<ApiError | null>(null), [busy, setBusy] = useState(false);
  const images = useData<{ images: string[] }>(visible && start === "image" ? `${flowsPath(shop)}&images=1` : null), listings = useData<{ listings: { id: string; title: string; price: number; currency: string }[] }>(visible && start === "listing" ? `${flowsPath(shop)}&listings=1` : null);
  async function upload() {
    const answer = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 1 }), file = answer.assets?.[0];
    if (answer.canceled || !file) return;
    setBusy(true); setRefused(null);
    const form = new FormData();
    form.append("shop", shop); form.append("action", "upload"); form.append("file", { uri: file.uri, name: file.fileName ?? "image.jpg", type: file.mimeType ?? "image/jpeg" } as unknown as Blob);
    try { setImage((await api<{ id: string }>("/api/mobile/v1/ai", { form })).id); await images.refresh(); } catch (failure) { setRefused(failure as ApiError); } finally { setBusy(false); }
  }
  return (
    <Sheet visible={visible} title={start === "image" ? t("Choose an image") : start === "listing" ? t("Choose a listing") : t("Launch now?")} onClose={onClose}>
      {start === "image" && <><Button label={t("From your phone")} kind="quiet" busy={busy} onPress={upload} /><ScrollView style={{ flexGrow: 0, maxHeight: 340 }} contentContainerStyle={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{[...new Set([...(image ? [image] : []), ...(images.data?.images ?? [])])].map((id, index) => <Tap key={id} role="radio" state={{ checked: image === id }} label={t("Image {count}", { count: index + 1 })} onPress={() => setImage(id)} style={{ width: "31%", aspectRatio: 1, borderWidth: 3, borderColor: image === id ? colors.blue : "transparent" }}><Picture shop={shop} id={id} style={{ flex: 1 }} /></Tap>)}</ScrollView></>}
      {start === "listing" && <ScrollView style={{ flexGrow: 0, maxHeight: 420 }}>{!listings.data && !listings.error && <Bones rows={3} />}{listings.data?.listings.map((one, index) => <Tap key={one.id} role="radio" state={{ checked: listing === one.id }} onPress={() => setListing(one.id)} sink={0.99} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 62, borderTopWidth: index ? 1 : 0, borderColor: colors.rule }}><View style={{ width: 4, height: 34, backgroundColor: listing === one.id ? colors.blue : "transparent" }} /><Text numberOfLines={2} style={{ flex: 1, color: colors.ink, fontFamily: listing === one.id ? font.bold : font.medium, fontSize: 15, lineHeight: 20 }}>{one.title}</Text><Text style={{ color: colors.muted, fontFamily: font.medium, fontSize: 14 }}>{money(locale, one.price, one.currency)}</Text></Tap>)}</ScrollView>}
      {start === "watch" && <Body muted>{t("It looks for a product now. If it finds one, you see it here.")}</Body>}
      {text && <Body style={{ color: colors.warn }}>{text}</Body>}
      <Problem error={refused ?? images.error ?? listings.error ?? problem} />
      <Button label={price} disabled={(start === "image" && !image) || (start === "listing" && !listing)} onPress={() => onLaunch({ ...(image && start === "image" ? { image } : {}), ...(listing && start === "listing" ? { listing } : {}) })} />
    </Sheet>
  );
}

/** How often it works by itself, and the most it may spend a day. */
function Timing({ visible, flow, pace, problem, onClose, onDone }: { visible: boolean; flow: FlowPlan; pace: (hours: number) => string; problem: ApiError | null; onClose: () => void; onDone: (watch: FlowPlan["watch"]) => Promise<void> }) {
  const { t, locale } = usePrefs();
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const [every, setEvery] = useState(flow.watch?.every ?? 24), [hour, setHour] = useState(flow.watch?.hour ?? 8), [cap, setCap] = useState(flow.watch?.cap ?? Math.max(1, flow.credits)), least = Math.max(1, flow.credits);
  return (
    <Sheet visible={visible} title={t("Works by itself")} onClose={onClose}>
      <Row>{PACES.map((item) => <Choice key={item} label={pace(item)} on={every === item} onPress={() => setEvery(item)} />)}</Row>
      <Body muted>{every === 24 ? t("At") : t("Starting at")}</Body>
      <Stepper label={t("Time")} value={new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(new Date(2026, 0, 1, hour))} onDown={() => setHour((hour + 23) % 24)} onUp={() => setHour((hour + 1) % 24)} />
      <Body muted>{t("Credits a day at most")}</Body>
      <Stepper label={t("Credits a day at most")} value={count(locale, cap)} onDown={() => setCap(Math.max(least, cap - least))} onUp={() => setCap(Math.min(5000, cap + least))} />
      <Problem error={problem} />
      <Button label={flow.watch ? t("Save") : t("Turn on")} onPress={() => onDone({ every, hour, zone, cap })} />
      {flow.watch && <Button label={t("Turn off")} kind="quiet" onPress={() => onDone(null)} />}
    </Sheet>
  );
}
