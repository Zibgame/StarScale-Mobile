import { useRouter } from "expo-router";
import { Image, Pressable, Text, View, type ImageStyle, type StyleProp } from "react-native";
import type { Sheet } from "@/components/listing";
import { authHeader } from "@/lib/api";
import { API } from "@/lib/config";
import { font, usePrefs } from "@/lib/prefs";
import { useData } from "@/lib/useData";

export type FlowState = "running" | "asking" | "failed" | "done" | "cancelled";
export type FlowRow = { id: string; name: string; state: FlowState; created: string; image: string | null; drafts: number };
export type FlowDraft = { run: string; title: string; cover: string | null; published: boolean; url: string | null; description: string; tags: string[]; photos: string[]; sheet: Sheet | null };
export type FlowDetail = FlowRow & {
  error: string | null; spent: number; product: string | null; /** The product of the market it started from. */ source: { id: number; title: string; photo: string | null } | null; results: FlowDraft[]; images: string[]; can_publish: boolean; fee_usd: number;
  ask: { place: string; note: string; images: string[]; image: string | null; photos: string[]; texts: { title: string; description: string; tags: string[] } | null; draft: FlowDraft | null; redo: { from: "image" | "listing"; credits: number }[]; /** What the seller chose to see here. */ show: { source: boolean; image: boolean; listing: boolean }; /** Drafts that a yes puts on sale. */ sells: number } | null;
};
export const flowsPath = (shop: string) => `/api/mobile/v1/flows?shop=${shop}`;

/** A picture of this shop, fetched with the phone's own token: it is never public. */
export function Picture({ shop, id, large, style, fit = "cover" }: { shop: string; id: string; large?: boolean; style?: StyleProp<ImageStyle>; fit?: "cover" | "contain" }) {
  return <Image accessibilityIgnoresInvertColors source={{ uri: `${API}${flowsPath(shop)}&asset=${id}${large ? "&large=1" : ""}`, headers: authHeader() }} resizeMode={fit} style={[{ backgroundColor: "#050A22" }, style]} />;
}

/** On Today, only when a flow of this shop waits for an answer. */
export function Waiting({ shop, active }: { shop: string; active: boolean }) {
  const { t } = usePrefs();
  const router = useRouter();
  const runs = useData<{ runs: FlowRow[] }>(flowsPath(shop), active ? 60_000 : 0).data?.runs.filter((run) => run.state === "asking") ?? [];
  const first = runs[0];
  if (!first) return null;
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push(runs.length === 1 ? { pathname: "/flow", params: { shop, run: first.id } } : "/flows")} style={{ flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: "#2047FD", minHeight: 72, marginBottom: 14 }}>
      {first.image ? <Picture shop={shop} id={first.image} style={{ width: 72, height: 72 }} /> : null}
      <View style={{ flex: 1, paddingVertical: 12, paddingLeft: first.image ? 0 : 16 }}>
        <Text style={{ color: "#fff", fontFamily: font.bold, fontSize: 17 }}>{t("Waiting for your OK")}</Text>
        <Text numberOfLines={1} style={{ color: "#fff", fontFamily: font.regular, fontSize: 14 }}>{runs.length > 1 ? t("{count} flows", { count: runs.length }) : first.name || "StarFlow"}</Text>
      </View>
      <Text style={{ color: "#fff", fontSize: 24, paddingRight: 16 }}>›</Text>
    </Pressable>
  );
}
