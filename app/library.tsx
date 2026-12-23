import { useIsFocused, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { listingsPath, ShopShot, stateWords, type LibraryItem } from "@/components/create";
import { Body, Button, Choice, Confirm, Failure, Page, Title } from "@/components/ui";
import { api, type ApiError } from "@/lib/api";
import { font, usePrefs } from "@/lib/prefs";
import { useShops } from "@/lib/shops";
import { useData } from "@/lib/useData";

const groups = [["All", () => true], ["Drafts", (item: LibraryItem) => !item.published && !item.gone], ["Published", (item: LibraryItem) => item.published && !item.off && !item.gone], ["Off sale", (item: LibraryItem) => item.off], ["No longer on Etsy", (item: LibraryItem) => item.gone]] as const;
/** A draft goes away on Etsy too; anything else only leaves StarScale. */
const erases = (item: LibraryItem) => item.drafted && !item.published && !item.gone;

/** Every listing made for the active shop, as it stands on Etsy now. */
export default function Library() {
  const { t, colors, locale } = usePrefs();
  const { shop } = useShops();
  const router = useRouter();
  const focused = useIsFocused();
  const state = useData<{ listings: LibraryItem[] }>(shop ? `${listingsPath(shop.id)}&made=1` : null);
  const [group, setGroup] = useState<string>("All");
  const [asked, setAsked] = useState<LibraryItem | null>(null);
  const [problem, setProblem] = useState<ApiError | null>(null);
  const shopId = shop?.id, refresh = state.refresh;
  // Etsy is asked behind the screen each time it is opened (the server asks at most once a minute).
  useEffect(() => {
    if (!focused || !shopId) return;
    void refresh();
    void api("/api/mobile/v1/listings", { body: { action: "sync", shop: shopId } }).then(() => refresh(), () => undefined);
  }, [focused, shopId, refresh]);
  const all = state.data?.listings ?? [];
  const shown = groups.map(([name, holds]) => ({ name, items: all.filter(holds) })).filter((one) => one.name === "All" || one.items.length);
  const chosen = shown.find((one) => one.name === group) ?? shown[0]!;
  async function leave() {
    if (!shop || !asked) return;
    setProblem(null);
    try { await api("/api/mobile/v1/listings", { body: { action: erases(asked) ? "delete" : "remove", shop: shop.id, id: asked.id } }); } catch (failure) { setProblem(failure as ApiError); }
    setAsked(null);
    await refresh();
  }
  return (
    <Page standalone refresh={() => void refresh()}>
      <Title accent={t("listings")}>{t("Your")}</Title>
      {state.error && !state.data && <Failure error={state.error} retry={() => void refresh()} />}
      {!state.data && !state.error && <Body muted>{t("Loading…")}</Body>}
      {problem && <Failure error={problem} retry={() => setProblem(null)} />}
      {state.data && all.length === 0 && <><Body muted>{t("Nothing yet.")}</Body><Button label={t("Create a listing")} onPress={() => router.push("/create")} /></>}
      {shown.length > 2 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {shown.map((one) => <Choice key={one.name} label={`${t(one.name)} · ${one.items.length}`} on={chosen.name === one.name} onPress={() => setGroup(one.name)} />)}
        </ScrollView>
      )}
      {shop && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 24 }}>
          {chosen.items.map((item) => {
            const name = item.title || t("New listing");
            return (
              <View key={item.id} style={{ width: "48%" }}>
                <Pressable accessibilityRole="button" accessibilityLabel={`${name}, ${stateWords(item, t)}`} onPress={() => router.push({ pathname: "/listing", params: { shop: shop.id, run: item.id } })} style={({ pressed }) => ({ gap: 6, opacity: pressed ? 0.7 : 1 })}>
                  <View style={{ aspectRatio: 1, borderWidth: 1, borderColor: colors.rule }}>
                    <ShopShot shop={shop.id} asset={item.photos[0]} style={{ width: "100%", height: "100%", opacity: item.gone ? 0.4 : 1 }} />
                    <Text style={{ position: "absolute", left: 0, bottom: 0, backgroundColor: item.state === "failed" ? "#C4232B" : item.published && !item.off && !item.gone ? "#2047FD" : "#111318", color: "#F3F1EB", fontFamily: font.bold, fontSize: 12, paddingHorizontal: 8, paddingVertical: 5 }}>{stateWords(item, t)}</Text>
                  </View>
                  <Text numberOfLines={2} style={{ color: colors.ink, fontFamily: font.bold, fontSize: 15, lineHeight: 19 }}>{name}</Text>
                  <Text style={{ color: colors.muted, fontFamily: font.regular, fontSize: 13 }}>{new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" }).format(new Date(item.created))}</Text>
                </Pressable>
                {item.state !== "running" && (
                  <Pressable accessibilityRole="button" accessibilityLabel={`${erases(item) ? t("Delete") : t("Remove")}, ${name}`} onPress={() => setAsked(item)} style={{ position: "absolute", top: 1, right: 1, width: 44, height: 44, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(17,19,24,.72)" }}>
                    <Svg width={20} height={20} viewBox="0 0 24 24"><Path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" fill="none" stroke="#F3F1EB" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" /></Svg>
                  </Pressable>
                )}
              </View>
            );
          })}
        </View>
      )}
      <Confirm danger visible={asked !== null} title={asked && erases(asked) ? t("Delete this draft?") : t("Remove this listing?")} action={asked && erases(asked) ? t("Delete") : t("Remove")} onCancel={() => setAsked(null)} onConfirm={leave}
        text={asked && erases(asked) ? t("It is deleted on Etsy too. This cannot be undone.") : asked?.published && !asked.off && !asked.gone ? t("It leaves StarScale only. On Etsy it stays on sale.") : t("It leaves StarScale only. Nothing changes on Etsy.")} />
    </Page>
  );
}
