import { useRouter } from "expo-router";
import { memo, useCallback, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Image, Pressable, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { marketShot } from "@/components/listing";
import { Body, Choice, Failure, Row, Title, TopBar } from "@/components/ui";
import { api, authHeader, type ApiError } from "@/lib/api";
import { ideasPath, remember, type IdeaHome, type Product } from "@/lib/ideas";
import { font, usePrefs } from "@/lib/prefs";
import { useShops } from "@/lib/shops";
import { useData } from "@/lib/useData";

const Tile = memo(function Tile({ item, saved, onOpen }: { item: Product; saved: boolean; onOpen: (item: Product) => void }) {
  const { t, colors, locale } = usePrefs();
  return (
    <Pressable accessibilityRole="button" onPress={() => onOpen(item)} style={{ flex: 1, maxWidth: "50%", backgroundColor: colors.card, borderWidth: 1, borderColor: saved ? colors.blue : colors.rule }}>
      {item.photo ? <Image source={{ uri: marketShot(item.photo), headers: authHeader() }} style={{ width: "100%", aspectRatio: 1, backgroundColor: "#050A22" }} /> : <View style={{ width: "100%", aspectRatio: 1, backgroundColor: "#050A22" }} />}
      <View style={{ position: "absolute", top: 8, left: 8, backgroundColor: "#2047FD", paddingHorizontal: 9, paddingVertical: 4 }}><Text style={{ color: "#fff", fontFamily: font.bold, fontSize: 14 }}>{item.score}</Text></View>
      <View style={{ padding: 10, gap: 4 }}>
        <Text numberOfLines={2} style={{ color: colors.ink, fontFamily: font.medium, fontSize: 13, lineHeight: 18, minHeight: 36 }}>{item.title}</Text>
        <Text style={{ color: colors.ink, fontFamily: font.bold, fontSize: 15 }}>{item.price ? new Intl.NumberFormat(locale, { style: "currency", currency: item.price.currency }).format(item.price.value) : "—"}</Text>
        <Text style={{ color: item.sales ? colors.ok : colors.muted, fontFamily: font.regular, fontSize: 12 }}>{item.sales ? t("~{count} sales a month", { count: item.sales }) : t("Sales unknown")}</Text>
      </View>
    </Pressable>
  );
});

/** Product ideas: search the market, or the products saved for the active shop. */
export default function Ideas() {
  const { t, colors } = usePrefs();
  const { shop } = useShops();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const home = useData<IdeaHome>(shop ? ideasPath(shop.id) : null);
  const [tab, setTab] = useState<"search" | "saved">("search");
  const [words, setWords] = useState("");
  const [found, setFound] = useState<{ q: string; items: Product[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<ApiError | null>(null);
  const kept = useData<{ items: Product[] }>(shop && tab === "saved" ? `${ideasPath(shop.id)}&saved=1` : null);
  const items = tab === "saved" ? kept.data?.items ?? [] : found?.items ?? [];
  const saved = home.data?.saved ?? [], left = home.data?.allowance;
  useEffect(() => { if (kept.data) remember(kept.data.items); }, [kept.data]);

  async function search() {
    const q = words.trim();
    if (q.length < 2 || busy) return;
    setBusy(true); setProblem(null);
    try {
      const result = await api<{ items: Product[] }>("/api/mobile/v1/ideas", { body: { action: "search", q } });
      remember(result.items);
      setFound({ q, items: result.items });
      void home.refresh();
    } catch (failure) { setProblem(failure as ApiError); } finally { setBusy(false); }
  }
  const open = useCallback((item: Product) => { if (shop) { remember([item]); router.push({ pathname: "/idea", params: { shop: shop.id, product: String(item.id) } }); } }, [router, shop]);
  const waiting = tab === "saved" ? kept.loading && !kept.data : busy;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <TopBar />
      <FlatList
        data={waiting ? [] : items} keyExtractor={(item) => String(item.id)} numColumns={2} columnWrapperStyle={{ gap: 10 }} contentContainerStyle={{ padding: 20, gap: 10, paddingBottom: 40 + insets.bottom }}
        keyboardShouldPersistTaps="handled" initialNumToRender={6} maxToRenderPerBatch={6} windowSize={5}
        renderItem={({ item }) => <Tile item={item} saved={saved.includes(item.id)} onOpen={open} />}
        ListHeaderComponent={
          <View style={{ gap: 14, paddingBottom: 6 }}>
            <Title accent={t("ideas")}>{t("Product")}</Title>
            <Row>
              <Choice label={t("Search")} on={tab === "search"} onPress={() => setTab("search")} />
              <Choice label={t("Saved · {count}", { count: saved.length })} on={tab === "saved"} onPress={() => setTab("saved")} />
            </Row>
            {tab === "search" && (
              <View style={{ flexDirection: "row", borderWidth: 1, borderColor: colors.rule, backgroundColor: colors.card }}>
                <TextInput value={words} onChangeText={setWords} onSubmitEditing={() => void search()} returnKeyType="search" maxLength={100} autoCorrect={false} accessibilityLabel={t("What would a buyer type?")} placeholder={t("What would a buyer type?")} placeholderTextColor={colors.muted} style={{ flex: 1, minHeight: 54, paddingHorizontal: 14, color: colors.ink, fontFamily: font.regular, fontSize: 17 }} />
                <Pressable accessibilityRole="button" accessibilityLabel={t("Search")} disabled={busy || words.trim().length < 2} onPress={() => void search()} style={{ width: 58, alignItems: "center", justifyContent: "center", backgroundColor: colors.blue, opacity: words.trim().length < 2 ? 0.5 : 1 }}>
                  <Text style={{ color: "#fff", fontSize: 22 }}>→</Text>
                </Pressable>
              </View>
            )}
            {tab === "search" && left?.limit != null && <Body muted>{t("{count} free searches left today", { count: Math.max(0, left.limit - left.used) })}</Body>}
            {waiting && <View style={{ alignItems: "center", gap: 12, paddingVertical: 50 }}><ActivityIndicator size="large" color={colors.blue} /><Body muted>{tab === "search" ? t("Reading 750 listings. About 15 seconds.") : t("Loading…")}</Body></View>}
            {!waiting && tab === "search" && problem && <Failure error={problem} retry={() => void search()} />}
            {!waiting && tab === "saved" && kept.error && !kept.data && <Failure error={kept.error} retry={() => void kept.refresh()} />}
            {!waiting && tab === "saved" && kept.data && !items.length && <Body muted>{t("Nothing saved for this shop yet.")}</Body>}
            {!waiting && tab === "search" && found && !problem && <Body muted>{items.length ? t("{count} products buyers want", { count: items.length }) : t("Nothing found. Try other words.")}</Body>}
          </View>
        }
      />
    </View>
  );
}
