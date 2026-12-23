import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Heart, Tile } from "@/components/ideas";
import { Body, Choice, Failure, Title, TopBar } from "@/components/ui";
import { api, type ApiError } from "@/lib/api";
import { ideasPath, keepFound, lastFound, lastWords, proven, remember, sorted, sorts, type Found, type IdeaHome, type Product, type Sort } from "@/lib/ideas";
import { font, usePrefs } from "@/lib/prefs";
import { useShops } from "@/lib/shops";
import { useData } from "@/lib/useData";

/** Etsy's search reads English best: these go as they are, in every language. */
const starters = ["ceramic mug", "tote bag", "wall art", "embroidered sweatshirt", "personalized gift", "stickers", "phone case", "candle"];

/** Product ideas: search the market and scroll, or the products saved for the active shop. What was found last is there when it opens. */
export default function Ideas() {
  const { t, colors } = usePrefs();
  const { shop } = useShops();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const home = useData<IdeaHome>(shop ? ideasPath(shop.id) : null);
  const [saving, setSaving] = useState(false);
  const [words, setWords] = useState("");
  const [recent, setRecent] = useState<string[]>([]);
  const [found, setFound] = useState<Found | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<ApiError | null>(null);
  const [sort, setSort] = useState<Sort>("score");
  const [only, setOnly] = useState(false);
  const [loose, setLoose] = useState(false);
  const list = useRef<FlatList<Product[]>>(null), searching = useRef(false);
  const base = shop && saving ? `${ideasPath(shop.id)}&saved=1` : null;
  const kept = useData<{ items: Product[] }>(base && (loose ? `${base}&loose=1` : base));
  // What the heart shows before the server answers, for this shop only.
  const [marks, setMarks] = useState<{ shop: string; on: Record<number, boolean> }>({ shop: "", on: {} });
  const mine = marks.shop === shop?.id ? marks.on : {};
  const served = home.data?.saved ?? [];
  const isSaved = (id: number) => mine[id] ?? served.includes(id);
  const count = served.filter((id) => mine[id] !== false).length + Object.entries(mine).filter(([id, on]) => on && !served.includes(Number(id))).length;
  const others = home.data?.loose?.length ?? 0, left = home.data?.allowance;

  useEffect(() => {
    void lastWords().then(setRecent);
    void lastFound().then((last) => { if (last) { remember(last.items); setFound((now) => now ?? last); setWords((now) => now || last.q); } });
  }, []);
  useEffect(() => { if (kept.data) remember(kept.data.items); }, [kept.data]);
  // Back from a product, or from the site: the list is the account's, read again.
  const { refresh } = home;
  useFocusEffect(useCallback(() => { void refresh().then(() => setMarks({ shop: "", on: {} })); }, [refresh]));

  async function search(asked = words) {
    const q = asked.trim();
    if (q.length < 2 || searching.current) return;
    searching.current = true;
    setWords(q); setBusy(true); setProblem(null); setSaving(false); setOnly(false);
    try {
      const { items } = await api<{ items: Product[] }>("/api/mobile/v1/ideas", { body: { action: "search", q } });
      remember(items);
      setFound({ q, items });
      list.current?.scrollToOffset({ offset: 0, animated: false });
      if (items.length) setRecent(await keepFound({ q, items }));
      void home.refresh();
    } catch (failure) { setProblem(failure as ApiError); } finally { setBusy(false); searching.current = false; }
  }
  const open = useCallback((item: Product) => { if (shop) { remember([item]); router.push({ pathname: "/idea", params: { shop: shop.id, product: String(item.id) } }); } }, [router, shop]);
  const save = async (item: Product) => {
    if (!shop) return;
    const on = !isSaved(item.id), at = shop.id;
    const mark = (value: boolean) => setMarks((now) => ({ shop: at, on: { ...(now.shop === at ? now.on : {}), [item.id]: value } }));
    mark(on);
    setProblem(null);
    try {
      const { saved } = await api<{ saved: number[] }>("/api/mobile/v1/ideas", { body: { action: saving && loose && on ? "move" : "save", shop: at, product: item.id, saved: on } });
      if (saved.includes(item.id) !== on) mark(!on);   // the list is full
    } catch (failure) { mark(!on); setProblem(failure as ApiError); }
  };
  // The tiles keep one function, so that a touch on a heart redraws one tile and not the whole grid.
  const latest = useRef(save);
  latest.current = save;
  const onSave = useCallback((item: Product) => void latest.current(item), []);

  const source = saving ? kept.data?.items : found?.items;
  const shown = useMemo(() => {
    const items = (source ?? []).filter((item) => !only || proven(item));
    return saving && sort === "score" ? items : sorted(items, sort);
  }, [source, only, saving, sort]);
  const waiting = saving ? kept.loading && !kept.data : busy;
  const rows = useMemo(() => { const pairs: Product[][] = []; if (!waiting) for (let at = 0; at < shown.length; at += 2) pairs.push(shown.slice(at, at + 2)); return pairs; }, [shown, waiting]);
  const names: Record<Sort, string> = { score: saving ? t("My order") : t("Best score"), sales: t("Most sold"), new: t("Newest"), price: t("Cheapest") };
  const suggestions = [...recent, ...starters.filter((item) => !recent.includes(item))].slice(0, 10);
  // Closed for this account, or nothing answers: said once, instead of an empty screen.
  const error = saving ? (kept.data ? problem : kept.error) : problem ?? (home.data ? null : home.error);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <TopBar />
      <View style={{ flexDirection: "row", gap: 8, paddingHorizontal: 20, paddingTop: 6, paddingBottom: 12 }}>
        <View style={{ flex: 1, flexDirection: "row", borderWidth: 1, borderColor: colors.rule, backgroundColor: colors.card }}>
          <TextInput value={words} onChangeText={setWords} onSubmitEditing={() => void search()} selectTextOnFocus returnKeyType="search" maxLength={100} autoCorrect={false} autoCapitalize="none" accessibilityLabel={t("What would a buyer type?")} placeholder={t("What would a buyer type?")} placeholderTextColor={colors.muted} style={{ flex: 1, minWidth: 0, minHeight: 52, paddingHorizontal: 14, color: colors.ink, fontFamily: font.regular, fontSize: 17 }} />
          <Pressable accessibilityRole="button" accessibilityLabel={t("Search")} accessibilityState={{ busy }} disabled={busy || words.trim().length < 2} onPress={() => void search()} style={{ width: 52, alignItems: "center", justifyContent: "center", backgroundColor: "#2047FD", opacity: words.trim().length < 2 ? 0.5 : 1 }}>
            {busy ? <ActivityIndicator color="#fff" /> : <Text style={{ color: "#fff", fontSize: 22 }}>→</Text>}
          </Pressable>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t("Saved · {count}", { count })} accessibilityState={{ selected: saving }} onPress={() => { setSaving(!saving); setLoose(false); setOnly(false); setSort("score"); setProblem(null); }} style={{ minWidth: 64, height: 54, flexDirection: "row", gap: 5, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: saving ? "#2047FD" : colors.rule, backgroundColor: saving ? "#2047FD" : colors.card }}>
          <Heart on={saving} color={saving ? "#fff" : colors.ink} size={22} />
          <Text style={{ color: saving ? "#fff" : colors.ink, fontFamily: font.bold, fontSize: 15 }}>{count}</Text>
        </Pressable>
      </View>
      <FlatList
        ref={list} data={rows} keyExtractor={(row) => String(row[0]!.id)} extraData={[marks, home.data]} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, gap: 22, paddingBottom: 40 + insets.bottom }}
        keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" initialNumToRender={4} maxToRenderPerBatch={4} windowSize={7} removeClippedSubviews
        refreshControl={saving ? <RefreshControl tintColor={colors.blue} refreshing={false} onRefresh={() => { void kept.refresh(); void home.refresh(); }} /> : undefined}
        renderItem={({ item: row }) => (
          <View style={{ flexDirection: "row", gap: 12 }}>
            {row.map((item) => <Tile key={item.id} item={item} saved={isSaved(item.id)} onOpen={open} onSave={onSave} />)}
            {row.length === 1 && <View style={{ flex: 1 }} />}
          </View>
        )}
        ListHeaderComponent={
          <View style={{ gap: 14 }}>
            {!saving && !found && !busy && <Title accent={t("ideas")}>{t("Product")}</Title>}
            {!saving && !busy && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
                {suggestions.map((item) => <Choice key={item} label={item} on={found?.q === item} onPress={() => void search(item)} />)}
              </ScrollView>
            )}
            {saving && others > 0 && (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                <Choice label={shop?.name ?? ""} on={!loose} onPress={() => setLoose(false)} />
                <Choice label={t("Without a shop · {count}", { count: others })} on={loose} onPress={() => setLoose(true)} />
              </View>
            )}
            {!waiting && (source?.length ?? 0) > 1 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 18, paddingHorizontal: 20 }}>
                {sorts.map((item) => <Pressable key={item} accessibilityRole="button" accessibilityState={{ selected: sort === item }} onPress={() => setSort(item)} style={{ minHeight: 44, justifyContent: "center", borderBottomWidth: 2, borderColor: sort === item ? colors.blue : "transparent" }}><Text style={{ color: sort === item ? colors.ink : colors.muted, fontFamily: sort === item ? font.bold : font.medium, fontSize: 15 }}>{names[item]}</Text></Pressable>)}
                {(only || source!.some(proven)) && <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: only }} onPress={() => setOnly(!only)} style={{ minHeight: 44, justifyContent: "center" }}><Text style={{ color: only ? colors.ok : colors.muted, fontFamily: only ? font.bold : font.medium, fontSize: 15 }}>{only ? "✓ " : ""}{t("Proven sales")}</Text></Pressable>}
              </ScrollView>
            )}
            {!saving && left?.limit != null && <Body muted>{t("{count} free searches left today", { count: Math.max(0, left.limit - left.used) })}</Body>}
            {waiting && <View style={{ alignItems: "center", gap: 12, paddingVertical: 60 }}><ActivityIndicator size="large" color={colors.blue} /><Body muted>{saving ? t("Loading…") : t("Reading 750 listings. About 15 seconds.")}</Body></View>}
            {!waiting && error && <Failure error={error} retry={() => { if (!saving) { void home.refresh(); void search(); } else { setProblem(null); void kept.refresh(); } }} />}
            {!waiting && !error && saving && kept.data && !kept.data.items.length && <Body muted>{t("Nothing saved yet. Touch the heart on a product.")}</Body>}
            {!waiting && !error && !saving && found && !found.items.length && <Body muted>{t("Nothing found. Try other words.")}</Body>}
          </View>
        }
      />
    </View>
  );
}
