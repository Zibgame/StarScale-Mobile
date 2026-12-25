import { useIsFocused, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Compare, ListingSheet, shopShot } from "@/components/listing";
import { SaleDay } from "@/components/sale-day";
import { flowsPath, Picture, Plugged, type FlowDetail, type FlowDraft } from "@/components/flows";
import { Body, Bones, Button, Card, Choice, Confirm, Failure, Label, Page, Row, Title } from "@/components/ui";
import { chime } from "@/lib/alerts";
import { api, type ApiError } from "@/lib/api";
import { font, usePrefs } from "@/lib/prefs";
import { useShops } from "@/lib/shops";
import { useData } from "@/lib/useData";

/** The blocks a change can go back to. */
const blockNames: Record<string, string> = { read: "Reading the product", brief: "Reading the product", cut: "Cutting the sheet", photos: "Making the photos", publish: "Putting it on sale", design: "Create an image", rival: "Design variations", sheet: "Sheet of designs", custom: "My block", write: "Write the texts", make: "Listing from a template" };
/** The texts of a listing: the title at once, the rest on a touch. */
function Texts({ title, description, tags }: { title: string; description: string; tags: string[] }) {
  const { t, colors } = usePrefs();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 8 }}>
      {title ? <Text style={{ color: colors.ink, fontFamily: font.bold, fontSize: 18, lineHeight: 24 }}>{title}</Text> : null}
      {open && description ? <Body>{description}</Body> : null}
      {open && tags.length > 0 ? <Body muted>{tags.join(" · ")}</Body> : null}
      {!open && (description || tags.length > 0) ? <Pressable accessibilityRole="button" onPress={() => setOpen(true)} style={{ minHeight: 44, justifyContent: "center" }}><Text style={{ color: colors.blue, fontFamily: font.bold, fontSize: 15 }}>{t("Read the texts")}</Text></Pressable> : null}
    </View>
  );
}
function Photos({ shop, ids }: { shop: string; ids: string[] }) {
  if (!ids.length) return null;
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>{ids.map((id) => <Picture key={id} shop={shop} id={id} large={ids.length < 3} style={{ width: 210, height: 210 }} />)}</ScrollView>;
}

/** One run, of the shop named in the address, never of the shop that happens to be chosen. */
export default function Flow() {
  const { t, colors, buzz, settings } = usePrefs();
  const params = useLocalSearchParams<{ shop: string; run: string }>();
  const { shops } = useShops();
  const router = useRouter();
  const focused = useIsFocused();
  const shop = shops.find((item) => item.id === params.shop);
  const state = useData<FlowDetail>(shop && params.run ? `${flowsPath(shop.id)}&run=${params.run}` : null, focused ? 5_000 : 0);
  const run = state.data, ask = run?.ask ?? null;
  const [dropped, setDropped] = useState<string[]>([]);
  const [say, setSay] = useState<string | null>(null);
  const [from, setFrom] = useState(0);
  const [selling, setSelling] = useState<FlowDraft | null>(null);
  /** A photo is leaving: nothing is published with it meanwhile. */
  const [removing, setRemoving] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [problem, setProblem] = useState<ApiError | null>(null);

  async function send(body: Record<string, unknown>) {
    if (!shop) return;
    setProblem(null);
    try {
      await api("/api/mobile/v1/flows", { body: { shop: shop.id, run: params.run, ...body } });
      setSay(null); setDropped([]); buzz("done"); chime(settings, "go");
    } catch (failure) {
      setProblem(failure as ApiError);
    }
    await state.refresh();
  }

  /** Takes one photo off a draft that is not on sale yet. The refusal is told under the photo. */
  const removal = (draft: FlowDraft) => !shop || !run?.can_publish || draft.published ? undefined : async (image: number) => {
    setRemoving(true);
    try {
      await api("/api/mobile/v1/flows", { body: { action: "remove_photo", shop: shop.id, run: params.run, draft: draft.run, image } });
      void state.refresh();
    } finally {
      setRemoving(false);
    }
  };

  /** One photo of a draft, fixed, made again or replaced: the draft is a listing like any other. */
  const redoing = (draft: FlowDraft) => !shop || !run?.can_publish ? undefined : async (body: Record<string, unknown>) => {
    setRemoving(true);
    try {
      await api("/api/mobile/v1/listings", { body: { ...body, shop: shop.id, id: draft.run } });
    } finally {
      await state.refresh();
      setRemoving(false);
    }
  };

  const option = ask?.redo[from] ?? ask?.redo[0];
  const kept = ask?.images.filter((id) => !dropped.includes(id)) ?? [];
  const show = ask?.show, sheet = show?.listing !== false ? ask?.draft?.sheet ?? null : null;
  const original = (shown: boolean) => run?.source && shown ? <Compare source={run.source} made={(ask ? show?.image !== false && ask.image : run.images.at(-1)) ? shopShot(params.shop, { asset: (ask?.image ?? run.images.at(-1))! }) : null} onOpen={() => router.push({ pathname: "/idea", params: { shop: params.shop, product: String(run.source!.id), run: params.run } })} /> : null;
  const seen = ask?.draft?.photos.length ? ask.draft.photos : ask?.photos ?? [];
  const texts = ask?.draft ?? ask?.texts ?? null;
  const drafts = run && run.state !== "running" && !ask ? run.results : [];

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <Page standalone about={shop?.name} refresh={state.refresh} footer={run && ask ? (say !== null && option ? (
              <View style={{ gap: 10 }}>
                <TextInput autoFocus multiline maxLength={600} value={say} onChangeText={setSay} accessibilityLabel={t("What should change?")} placeholder={t("What should change?")} placeholderTextColor={colors.muted} style={{ minHeight: 96, textAlignVertical: "top", color: colors.ink, fontFamily: font.regular, fontSize: 17, lineHeight: 24 }} />
                {ask.redo.length > 1 && <Row>{ask.redo.map((item, index) => <Choice key={item.from} label={item.type && blockNames[item.type] ? `${t(blockNames[item.type]!)}${item.rank ? ` ${item.rank}` : ""}` : (item.kind ?? item.from) === "image" ? t("The image") : t("The texts")} on={index === from} onPress={() => setFrom(index)} />)}</Row>}
                <Button label={option.credits ? t("Make it again · {count} credits", { count: option.credits }) : t("Make it again")} disabled={!say.trim()} onPress={() => send({ action: "redo", place: ask.place, say: say.trim(), from: option.from, agreed: option.credits })} />
                <Button label={t("Cancel")} kind="quiet" onPress={() => setSay(null)} />
              </View>
            ) : (
              <View style={{ gap: 10 }}>
                <Button label={ask.yes ? `${ask.yes}${ask.sells ? ` · $${(ask.sells * run.fee_usd).toFixed(2)}` : ""}` : ask.sells ? t("Publish · ${amount}", { amount: (ask.sells * run.fee_usd).toFixed(2) }) : ask.images.length ? t("Continue · {count}", { count: kept.length }) : t("Continue")} disabled={removing || (ask.images.length > 0 && !kept.length)} onPress={() => send({ action: "answer", place: ask.place, go: true, ...(ask.sells ? { sell: true } : {}), ...(ask.images.length ? { pick: kept } : {}) })} />
                <View style={{ flexDirection: "row", gap: 10 }}>
                  {option && <View style={{ flex: 1 }}><Button label={t("Change")} kind="quiet" onPress={() => { setFrom(0); setSay(""); }} /></View>}
                  <View style={{ flex: 1 }}><Button label={ask.no ? ask.no : ask.sells ? t("Do not publish") : t("Stop here")} kind="quiet" onPress={() => send({ action: "answer", place: ask.place, go: false })} /></View>
                </View>
              </View>
            )) : undefined}>
        <Title>{run?.name || "StarFlow"}</Title>
        {state.error && !run && <Failure error={state.error} retry={() => void state.refresh()} />}
        {!run && !state.error && <Bones />}

        {run && ask && (
          <>
            <Text style={{ color: colors.ink, fontFamily: font.bold, fontSize: 22, letterSpacing: -0.6 }}>{ask.note || (ask.images.length ? t("Which ones do you keep?") : t("Go on with this?"))}</Text>
            {ask.images.length > 0 ? (
              <Row>{ask.images.map((id, index) => (
                <Pressable key={id} accessibilityRole="checkbox" accessibilityLabel={t("Image {count}", { count: index + 1 })} accessibilityState={{ checked: !dropped.includes(id) }} onPress={() => setDropped(dropped.includes(id) ? dropped.filter((item) => item !== id) : [...dropped, id])} style={{ width: "31%", aspectRatio: 1, borderWidth: 3, borderColor: dropped.includes(id) ? "transparent" : colors.blue, opacity: dropped.includes(id) ? 0.35 : 1 }}>
                  <Picture shop={params.shop} id={id} style={{ flex: 1 }} />
                </Pressable>
              ))}</Row>
            ) : null}
            {ask.items ? <Plugged shop={params.shop} items={ask.items} removal={removal} redoing={redoing} onOriginal={() => { const product = ask.items?.find((item) => item.kind === "product"); if (product) router.push({ pathname: "/idea", params: { shop: params.shop, product: String(product.product.id), run: params.run } }); }} /> : <>
            {original(show?.source !== false)}
            {sheet && ask.draft ? <ListingSheet key={ask.draft.run} shop={params.shop} sheet={sheet} live={Boolean(ask.draft.published)} onRemove={removal(ask.draft)} onRedo={redoing(ask.draft)} /> : ask.images.length ? null : seen.length > 0 && show?.listing !== false ? <Photos shop={params.shop} ids={seen} /> : ask.image && show?.image !== false ? <Picture shop={params.shop} id={ask.image} large fit="contain" style={{ width: "100%", aspectRatio: 1 }} /> : null}
            {!sheet && texts && show?.listing !== false && <Texts title={texts.title} description={texts.description} tags={texts.tags} />}
            </>}
          </>
        )}

        {run && !ask && run.state === "running" && (
          <Card>
            <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}><ActivityIndicator color={colors.blue} /><Text style={{ color: colors.ink, fontFamily: font.bold, fontSize: 18 }}>{run.block && blockNames[run.block] ? t(blockNames[run.block]!) : t("In progress")}</Text></View>
            <Body muted>{t("You can close the app. You will be told.")}</Body>
            <Button label={t("Stop this run")} kind="quiet" onPress={() => setStopping(true)} />
          </Card>
        )}
        {run && run.state === "running" && !ask && run.image ? <Picture shop={params.shop} id={run.image} large fit="contain" style={{ width: "100%", aspectRatio: 1 }} /> : null}
        {run?.state === "failed" && <Card><Text style={{ color: colors.danger, fontFamily: font.bold, fontSize: 17 }}>{t("Stopped")}</Text>{run.error ? <Body>{run.error}</Body> : null}<Button label={t("Try again")} onPress={() => send({ action: "resume" })} /></Card>}

        {drafts.length > 0 && original(true)}
        {drafts.map((draft) => (
          <Card key={draft.run} style={draft.sheet ? { padding: 0, borderWidth: 0, backgroundColor: "transparent", gap: 14 } : undefined}>
            {draft.sheet ? <ListingSheet shop={params.shop} sheet={draft.sheet} live={Boolean(draft.published)} onRemove={removal(draft)} onRedo={redoing(draft)} /> : <><Photos shop={params.shop} ids={draft.photos.length ? draft.photos : draft.cover ? [draft.cover] : []} />
            <Texts title={draft.title} description={draft.description} tags={draft.tags} /></>}
            {draft.published ? <Label style={{ color: colors.ok }}>{t("Published")}</Label> : run?.can_publish ? <Button label={t("Publish · ${amount}", { amount: run.fee_usd.toFixed(2) })} disabled={removing} onPress={() => setSelling(draft)} /> : null}
            {!draft.published && run?.can_publish && <SaleDay at={draft.schedule?.at ?? null} fee={run.fee_usd.toFixed(2)} shop={shop?.name ?? ""} disabled={removing} onPick={async (body) => { await redoing(draft)?.(body); buzz("done"); }} />}
            <Button label={t("Open the listing")} kind="quiet" onPress={() => router.push({ pathname: "/listing", params: { shop: params.shop, run: draft.run } })} />
          </Card>
        ))}
        {run && !ask && run.state !== "running" && !drafts.length && run.images.length > 0 && <Photos shop={params.shop} ids={run.images} />}
        {run && !ask && run.state === "done" && !drafts.length && !run.images.length && <Body muted>{t("Finished")}</Body>}
        {run?.state === "cancelled" && !drafts.length && <Body muted>{t("Stopped")}</Body>}

        {problem && <Failure error={problem} retry={() => setProblem(null)} />}
        <Confirm danger visible={stopping} title={t("Stop this run?")} text={t("What is already made is kept. Credits already used are not given back.")} action={t("Stop this run")} onCancel={() => setStopping(false)} onConfirm={async () => { await send({ action: "stop" }); setStopping(false); }} />
        <Confirm visible={selling !== null} title={t("Put this listing on sale?")} text={t("Etsy charges ${amount} to {shop} for this listing.", { amount: (run?.fee_usd ?? 0.2).toFixed(2), shop: shop?.name ?? "" })} action={t("Publish")} onCancel={() => setSelling(null)} onConfirm={async () => { const draft = selling; if (draft) await send({ action: "publish", draft: draft.run }); setSelling(null); }} />
      </Page>
    </KeyboardAvoidingView>
  );
}
