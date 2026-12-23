import { useIsFocused, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Linking, Text, View } from "react-native";
import { listingsPath, ShopShot, stageWords, type ListingView } from "@/components/create";
import { ListingSheet } from "@/components/listing";
import { Body, Button, Confirm, Failure, Page } from "@/components/ui";
import { api, type ApiError } from "@/lib/api";
import { font, usePrefs } from "@/lib/prefs";
import { useShops } from "@/lib/shops";
import { useData } from "@/lib/useData";

/** One listing being made from a template, of the shop named in the address: its photos as they arrive, then the draft to put on sale. */
export default function Listing() {
  const { t, colors, locale } = usePrefs();
  const params = useLocalSearchParams<{ shop: string; run: string }>();
  const { shops } = useShops();
  const router = useRouter();
  const focused = useIsFocused();
  const [over, setOver] = useState(false);
  const shop = shops.find((item) => item.id === params.shop);
  const state = useData<ListingView>(shop && params.run ? `${listingsPath(shop.id)}&run=${params.run}` : null, focused && !over ? 4_000 : 0);
  const run = state.data;
  // Nothing moves any more once it is finished: the phone stops asking, unless one of its photos is being made again.
  const ended = run !== null && run.state !== "running", still = ended && !run.sheet?.photos.some((photo) => photo.redo?.open?.state === "making");
  if (still !== over) setOver(still);
  const [asking, setAsking] = useState<"publish" | "cancel" | "delete" | null>(null);
  const [removing, setRemoving] = useState(false);
  const [problem, setProblem] = useState<ApiError | null>(null);

  async function act(action: "resume" | "cancel" | "publish" | "remake") {
    if (!shop) return;
    setProblem(null);
    try { await api("/api/mobile/v1/listings", { body: { action, shop: shop.id, id: params.run } }); } catch (failure) { setProblem(failure as ApiError); }
    setAsking(null);
    await state.refresh();
  }
  // Opened once finished: is it still on Etsy? Asked once, behind the screen.
  const done = run?.state === "done", shopId = shop?.id, refresh = state.refresh;
  useEffect(() => {
    if (done && shopId) void api("/api/mobile/v1/listings", { body: { action: "look", shop: shopId, id: params.run } }).then(() => refresh(), () => undefined);
  }, [done, shopId, params.run, refresh]);
  async function erase() {
    if (!shop) return;
    setProblem(null);
    try {
      await api("/api/mobile/v1/listings", { body: { action: "delete", shop: shop.id, id: params.run } });
      setAsking(null);
      router.back();
    } catch (failure) { setAsking(null); setProblem(failure as ApiError); }
  }
  const remove = async (image: number) => {
    if (!shop) return;
    setRemoving(true);
    try { await api("/api/mobile/v1/listings", { body: { action: "remove_photo", shop: shop.id, id: params.run, image } }); void state.refresh(); } finally { setRemoving(false); }
  };
  const redo = async (body: Record<string, unknown>) => {
    if (!shop) return;
    setRemoving(true);
    try { await api("/api/mobile/v1/listings", { body: { ...body, shop: shop.id, id: params.run } }); } finally { await state.refresh(); setRemoving(false); }
  };
  const fee = (run?.fee_usd ?? 0.2).toFixed(2), gone = done && Boolean(run?.gone), draft = done && !gone && !run?.published;
  const says = !run ? "" : gone ? t("No longer on Etsy") : run.off ? t("Off sale") : run.published ? t("Published") : run.state === "done" ? t("Your draft is ready") : run.state === "failed" ? t("It stopped here") : run.state === "cancelled" ? t("Given up") : stageWords(run, t);
  return (
    <Page standalone refresh={() => void state.refresh()} footer={draft ? <Button label={t("Publish · ${amount}", { amount: fee })} disabled={removing} onPress={() => setAsking("publish")} /> : gone ? <Button label={t("Make the draft again, for free")} onPress={() => act("remake")} /> : run?.state === "failed" ? (
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}><Button label={t("Give up")} kind="quiet" onPress={() => setAsking("cancel")} /></View>
        <View style={{ flex: 1 }}><Button label={t("Go on")} onPress={() => act("resume")} /></View>
      </View>
    ) : undefined}>
      {!run && !state.error && <ActivityIndicator color={colors.blue} />}
      {state.error && !run && <Failure error={state.error} retry={() => void state.refresh()} />}
      {run && <>
        <View style={{ gap: 4 }}>
          <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={{ color: run.published && !gone && !run.off ? colors.ok : colors.ink, fontFamily: font.bold, fontSize: 32, lineHeight: 37, letterSpacing: -1.1 }}>{says}</Text>
          <Body muted>{shop?.name}</Body>
        </View>
        {run.state === "running" && <Body muted>{run.error ? t("Trying again by itself.") : t("You can close the app. It goes on without you.")}</Body>}
        {run.state === "failed" && <><Body style={{ color: colors.danger }}>{run.error ?? ""}</Body><Body muted>{t("What is done is kept, and not paid twice.")}</Body></>}
        {gone && <Body muted>{t("It was deleted there. Its photos and texts are kept here.")}</Body>}
        {run.schedule && !run.published && <Body>{t("Goes on sale by itself on {date}.", { date: new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(run.schedule.at)) })}</Body>}
        {run.unsent && <Body style={{ color: colors.danger }}>{run.unsent}</Body>}
        {problem && <Failure error={problem} retry={() => setProblem(null)} />}
        {run.published?.url && !gone && <Button label={`${t("See it on Etsy")} ↗`} kind="quiet" onPress={() => Linking.openURL(run.published!.url!)} />}
        {run.sheet && shop ? <ListingSheet shop={shop.id} sheet={run.sheet} live={Boolean(run.published)} onRemove={draft ? remove : undefined} onRedo={done && !gone ? redo : undefined} /> : (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            {run.photos.map((photo, index) => (
              <View key={index} accessible accessibilityLabel={`${t("Image {count}", { count: index + 1 })}${photo.state === "failed" ? `, ${t("Not made")}` : ""}`} style={{ width: "48%", aspectRatio: 1, backgroundColor: "#050A22", alignItems: "center", justifyContent: "center", borderWidth: photo.state === "failed" ? 2 : 0, borderColor: colors.danger }}>
                {photo.asset && shop ? <ShopShot shop={shop.id} asset={photo.asset} style={{ width: "100%", height: "100%" }} /> : photo.state === "failed" ? <Text style={{ color: "#fff", fontFamily: font.medium, fontSize: 14 }}>{t("Not made")}</Text> : run.state === "running" ? <ActivityIndicator color="#71B9FF" /> : null}
              </View>
            ))}
          </View>
        )}
        {run.state === "running" && <Button label={t("Give up")} kind="quiet" onPress={() => setAsking("cancel")} />}
        {draft && <Button label={t("Delete this draft")} kind="quiet" disabled={removing} onPress={() => setAsking("delete")} />}
        {ended && !draft && run.state !== "failed" && <Button label={t("Make the next one")} onPress={() => router.replace({ pathname: "/create", params: { shop: params.shop } })} />}
      </>}
      <Confirm visible={asking === "publish"} title={t("Put this listing on sale?")} text={t("Etsy charges ${amount} to {shop} for this listing.", { amount: fee, shop: shop?.name ?? "" })} action={t("Publish")} onCancel={() => setAsking(null)} onConfirm={() => act("publish")} />
      <Confirm danger visible={asking === "delete"} title={t("Delete this draft?")} text={t("It is deleted on Etsy too. This cannot be undone.")} action={t("Delete")} onCancel={() => setAsking(null)} onConfirm={erase} />
      <Confirm danger visible={asking === "cancel"} title={t("Give up this listing?")} text={run?.drafted ? t("The draft stays in your Etsy shop: delete it there if you do not need it.") : t("Credits already used are not given back.")} action={t("Give up")} onCancel={() => setAsking(null)} onConfirm={() => act("cancel")} />
    </Page>
  );
}
