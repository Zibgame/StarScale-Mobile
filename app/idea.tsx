import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { EtsyLink, Fact, Gallery, Long, marketShot, Tags } from "@/components/listing";
import { Body, Button, Card, Confirm, Failure, Label, Page } from "@/components/ui";
import { api, type ApiError } from "@/lib/api";
import { ideasPath, known, startOf, type Details, type IdeaHome, type Product } from "@/lib/ideas";
import { font, usePrefs } from "@/lib/prefs";
import { useShops } from "@/lib/shops";
import { useData } from "@/lib/useData";
import { uuid } from "@/lib/uuid";

/** One product of the market: its photos, its figures, and what can be started from it. With `run`, it is the original of that run. */
export default function Idea() {
  const { t, colors, locale } = usePrefs();
  const params = useLocalSearchParams<{ shop: string; product: string; run?: string }>();
  const { shops } = useShops();
  const router = useRouter();
  const shop = shops.find((item) => item.id === params.shop), id = Number(params.product);
  const home = useData<IdeaHome>(shop ? ideasPath(shop.id) : null);
  const state = useData<{ item: Product | null; details: Details }>(shop ? `${ideasPath(shop.id)}&product=${params.product}${params.run ? `&run=${params.run}` : ""}` : null);
  const item = state.data?.item ?? known(id), details = state.data?.details;
  const [saved, setSaved] = useState<boolean | null>(null);
  const [flow, setFlow] = useState<IdeaHome["flows"][number] | null>(null);
  const [problem, setProblem] = useState<ApiError | null>(null);
  // One number for this product: a double touch never launches twice.
  const press = useRef(uuid());
  useEffect(() => { if (home.data) setSaved(home.data.saved.includes(id)); }, [home.data, id]);
  const count = (value: number | null) => (value === null ? "—" : new Intl.NumberFormat(locale).format(value));
  const shots = (details?.photos.length ? details.photos : item?.photo ? [item.photo] : []).map(marketShot);

  async function save() {
    if (!shop) return;
    setProblem(null);
    try { setSaved((await api<{ saved: number[] }>("/api/mobile/v1/ideas", { body: { action: "save", shop: shop.id, product: id, saved: !saved } })).saved.includes(id)); void home.refresh(); } catch (failure) { setProblem(failure as ApiError); }
  }
  async function launch() {
    if (!shop || !flow || !item) return;
    setProblem(null);
    try {
      const { run } = await api<{ run: string }>("/api/mobile/v1/ideas", { body: { action: "launch", shop: shop.id, id: press.current, flow: flow.id, product: startOf(item), agreed: flow.credits } });
      press.current = uuid();
      router.push({ pathname: "/flow", params: { shop: shop.id, run } });
    } catch (failure) { setProblem(failure as ApiError); }
    setFlow(null);
  }

  return (
    <Page standalone refresh={() => void state.refresh()}>
      <Gallery shots={shots} />
      {!item && !details && !state.error && <ActivityIndicator color={colors.blue} />}
      {item && <>
        <Text style={{ color: colors.ink, fontFamily: font.bold, fontSize: 20, lineHeight: 27 }}>{item.title}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={{ color: colors.ink, fontFamily: font.bold, fontSize: 24 }}>{item.price ? new Intl.NumberFormat(locale, { style: "currency", currency: item.price.currency }).format(item.price.value) : "—"}</Text>
          <EtsyLink id={id} />
        </View>
      </>}
      {!item && details && <EtsyLink id={id} />}
      {!params.run && shop && item && (
        <View style={{ gap: 10 }}>
          {home.data?.flows.map((one) => <Button key={one.id} label={one.credits ? `${one.name || "StarFlow"} · ${t("{count} credits", { count: one.credits })}` : one.name || "StarFlow"} onPress={() => setFlow(one)} />)}
          {saved !== null && <Button label={saved ? t("Saved. Remove it") : t("Save this product")} kind="quiet" onPress={save} />}
        </View>
      )}
      {problem && <Failure error={problem} retry={() => setProblem(null)} />}
      {item && <Card>
        <Fact name={t("Score")} value={`${item.score} / 100`} />
        <Fact name={t("Sales a month (estimate)")} value={count(item.sales)} />
        <Fact name={t("Reviews in 90 days")} value={count(item.reviews)} />
        <Fact name={t("Views")} value={count(item.views)} />
        <Fact name={t("Favorites")} value={count(item.favorites)} />
        <Fact name={t("Shop")} value={[item.shop, item.shopSales !== null ? t("{count} sales", { count: count(item.shopSales) }) : null].filter(Boolean).join(" · ") || "—"} />
      </Card>}
      {state.error && !details && <Failure error={state.error} retry={() => void state.refresh()} />}
      {details?.description ? <Long>{details.description}</Long> : null}
      {item && item.tags.length > 0 && <Tags tags={item.tags} />}
      {details && details.latest.length > 0 && <Card><Label>{t("Latest reviews")}</Label>{details.latest.slice(0, 4).map((review, index) => <View key={index} style={{ gap: 3, paddingVertical: 6 }}><Text style={{ color: colors.warn, fontSize: 14 }}>{"★".repeat(Math.max(0, Math.min(5, review.rating)))}</Text>{review.text ? <Body>{review.text}</Body> : null}</View>)}</Card>}
      <Button label={t("Back")} kind="quiet" onPress={() => (router.canGoBack() ? router.back() : router.replace("/ideas"))} />
      <Confirm visible={flow !== null} title={flow?.name || "StarFlow"} text={t("Starts for {shop} and uses at most {count} credits.", { shop: shop?.name ?? "", count: flow?.credits ?? 0 })} action={t("Launch")} onCancel={() => setFlow(null)} onConfirm={launch} />
    </Page>
  );
}
