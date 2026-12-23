import { useRouter } from "expo-router";
import { Image, Pressable, Text, View, type ImageStyle, type StyleProp } from "react-native";
import type { SendRedo } from "@/components/photo-redo";
import { Compare, Fact, Gallery, ListingSheet, Long, marketShot, shopShot, type Sheet } from "@/components/listing";
import { authHeader } from "@/lib/api";
import { API } from "@/lib/config";
import { font, usePrefs } from "@/lib/prefs";
import { useData } from "@/lib/useData";

export type FlowState = "running" | "asking" | "failed" | "done" | "cancelled";
export type FlowRow = { id: string; name: string; state: FlowState; created: string; image: string | null; drafts: number };
/** A run of another shop of the account: it opens in that shop. */
export type OtherRun = FlowRow & { shop: string; shopName: string };
export type FlowDraft = { run: string; title: string; cover: string | null; published: boolean; url: string | null; description: string; tags: string[]; photos: string[]; sheet: Sheet | null };
/** What the seller plugged into "Confirm on my phone". */
export type Shown = { kind: "listing"; draft: FlowDraft } | { kind: "image"; asset: string } | { kind: "photo"; path: string } | { kind: "text"; text: string }
  | { kind: "fact"; name: "title" | "price" | "score"; value: string | number } | { kind: "product"; product: { id: number; title: string; photo: string | null } };
export type FlowDetail = FlowRow & {
  error: string | null; /** The kind of block at work. */ block?: string | null; spent: number; product: string | null; /** The product of the market it started from. */ source: { id: number; title: string; photo: string | null } | null; results: FlowDraft[]; images: string[]; can_publish: boolean; fee_usd: number;
  ask: { /** The seller's own words on the buttons. */ yes?: string; no?: string; /** Null when nothing is plugged: everything is shown. */ items?: Shown[] | null; place: string; note: string; images: string[]; image: string | null; photos: string[]; texts: { title: string; description: string; tags: string[] } | null; draft: FlowDraft | null; redo: { from: string; credits: number; kind?: "image" | "listing"; /** The block the seller chose, and which one when several are alike. */ type?: string; rank?: number }[]; /** What the seller chose to see here. */ show: { source: boolean; image: boolean; listing: boolean }; /** Drafts that a yes puts on sale. */ sells: number } | null;
};
export const flowsPath = (shop: string) => `/api/mobile/v1/flows?shop=${shop}`;

/** A picture of this shop, fetched with the phone's own token: it is never public. */
export function Picture({ shop, id, large, style, fit = "cover" }: { shop: string; id: string; large?: boolean; style?: StyleProp<ImageStyle>; fit?: "cover" | "contain" }) {
  return <Image accessibilityIgnoresInvertColors source={{ uri: `${API}${flowsPath(shop)}&asset=${id}${large ? "&large=1" : ""}`, headers: authHeader() }} resizeMode={fit} style={[{ backgroundColor: "#050A22" }, style]} />;
}

/** The pictures first, side by side with the original when it is plugged, then the words, then the whole listing. */
export function Plugged({ shop, items, onOriginal, removal, redoing }: { redoing: (draft: FlowDraft) => SendRedo | undefined; shop: string; items: Shown[]; onOriginal: () => void; removal: (draft: FlowDraft) => ((image: number) => Promise<unknown>) | undefined }) {
  const { t, locale } = usePrefs();
  const product = items.find((item) => item.kind === "product"), made = items.find((item) => item.kind === "image");
  const shots = items.flatMap((item) => (item.kind === "image" ? [shopShot(shop, { asset: item.asset })] : item.kind === "photo" ? [marketShot(item.path)] : []));
  const names = { title: t("Title"), price: t("Price"), score: t("Score") };
  return (
    <>
      {product && <Compare source={product.product} made={made ? shopShot(shop, { asset: made.asset }) : null} onOpen={onOriginal} />}
      {shots.length > 0 && <Gallery shots={[...new Set(shots)]} />}
      {items.some((item) => item.kind === "fact") && <View>{items.map((item) => item.kind === "fact" ? <Fact key={item.name} name={names[item.name]} value={typeof item.value === "number" ? new Intl.NumberFormat(locale).format(item.value) : item.value} /> : null)}</View>}
      {items.map((item, index) => item.kind === "text" ? <Long key={index}>{item.text}</Long> : null)}
      {items.map((item) => item.kind !== "listing" ? null : item.draft.sheet ? <ListingSheet key={item.draft.run} shop={shop} sheet={item.draft.sheet} live={Boolean(item.draft.published)} onRemove={removal(item.draft)} onRedo={redoing(item.draft)} /> : <Long key={item.draft.run}>{[item.draft.title, item.draft.description].filter(Boolean).join("\n\n")}</Long>)}
    </>
  );
}

/** On Today, only when a flow waits for an answer, in this shop or in another one of the account. */
export function Waiting({ shop, active }: { shop: string; active: boolean }) {
  const { t } = usePrefs();
  const router = useRouter();
  const found = useData<{ runs: FlowRow[]; others?: OtherRun[] }>(flowsPath(shop), active ? 60_000 : 0).data;
  const runs: (FlowRow & { shop?: string; shopName?: string })[] = [...(found?.runs ?? []), ...(found?.others ?? [])].filter((run) => run.state === "asking");
  const first = runs[0];
  if (!first) return null;
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push(runs.length === 1 ? { pathname: "/flow", params: { shop: first.shop ?? shop, run: first.id } } : "/flows")} style={{ flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: "#2047FD", minHeight: 72, marginBottom: 14 }}>
      {first.image ? <Picture shop={first.shop ?? shop} id={first.image} style={{ width: 72, height: 72 }} /> : null}
      <View style={{ flex: 1, paddingVertical: 12, paddingLeft: first.image ? 0 : 16 }}>
        <Text style={{ color: "#fff", fontFamily: font.bold, fontSize: 17 }}>{t("Waiting for your OK")}</Text>
        <Text numberOfLines={1} style={{ color: "#fff", fontFamily: font.regular, fontSize: 14 }}>{runs.length > 1 ? t("{count} flows", { count: runs.length }) : [first.name || "StarFlow", first.shopName].filter(Boolean).join(" · ")}</Text>
      </View>
      <Text style={{ color: "#fff", fontSize: 24, paddingRight: 16 }}>›</Text>
    </Pressable>
  );
}
