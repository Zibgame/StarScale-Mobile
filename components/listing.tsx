import { useState } from "react";
import { Image, Linking, Modal, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { Body, Label } from "@/components/ui";
import { authHeader } from "@/lib/api";
import { API } from "@/lib/config";
import { font, usePrefs } from "@/lib/prefs";

/** The whole listing, as a buyer will find it. A photo is a file of the shop (`asset`) or one its template keeps (`kept`). */
export type Sheet = {
  title: string; description: string; tags: string[]; photos: ({ asset: string } | { kept: string })[];
  price: { from: number; to: number; currency: string } | null; options: { name: string; values: string[] }[]; asks: string[];
  category: string | null; section: string | null; shipping: string | null; days: { min: number; max: number } | null; returns: { yes: boolean; days: number } | null; materials: string[];
};
export const etsyPage = (id: number) => `https://www.etsy.com/listing/${id}`;
/** A public Etsy photo, passed on by StarScale: the phone never talks to Etsy itself. */
export const marketShot = (path: string) => `${API}/api/mobile/v1/ideas?photo=${encodeURIComponent(path.replace("https://i.etsystatic.com/", ""))}`;
export const shopShot = (shop: string, photo: { asset: string } | { kept: string }) => `${API}/api/mobile/v1/flows?shop=${shop}&${"asset" in photo ? `asset=${photo.asset}&large=1` : `kept=${photo.kept}`}`;

/** Photos to swipe, one at a time; a touch shows one on the whole screen. */
export function Gallery({ shots, height }: { shots: string[]; height?: number }) {
  const { t, colors } = usePrefs();
  const screen = useWindowDimensions(), width = screen.width - 40, tall = height ?? width;
  const [at, setAt] = useState(0), [full, setFull] = useState<number | null>(null);
  if (!shots.length) return null;
  const page = (x: number, wide: number) => Math.min(shots.length - 1, Math.max(0, Math.round(x / wide)));
  return (
    <View>
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={64} onScroll={(event) => setAt(page(event.nativeEvent.contentOffset.x, width))} style={{ width, height: tall, backgroundColor: "#050A22" }}>
        {shots.map((uri, index) => (
          <Pressable key={uri} accessibilityRole="imagebutton" accessibilityLabel={t("Image {count}", { count: index + 1 })} onPress={() => setFull(index)}>
            {/* Only what is near is loaded: a listing can hold twenty photos. */}
            {Math.abs(index - at) < 3 ? <Image source={{ uri, headers: authHeader() }} resizeMode="contain" style={{ width, height: tall }} /> : <View style={{ width, height: tall }} />}
          </Pressable>
        ))}
      </ScrollView>
      {shots.length > 1 && <View pointerEvents="none" style={{ position: "absolute", right: 10, bottom: 10, backgroundColor: "rgba(5,10,34,.8)", paddingHorizontal: 10, paddingVertical: 4 }}><Text style={{ color: "#fff", fontFamily: font.bold, fontSize: 13 }}>{at + 1} / {shots.length}</Text></View>}
      <Modal visible={full !== null} transparent animationType="fade" onRequestClose={() => setFull(null)}>
        <View style={{ flex: 1, backgroundColor: "#050A22" }}>
          <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} contentOffset={{ x: (full ?? 0) * screen.width, y: 0 }}>
            {shots.map((uri) => <Pressable key={uri} accessibilityLabel={t("Close")} onPress={() => setFull(null)}><Image source={{ uri, headers: authHeader() }} resizeMode="contain" style={{ width: screen.width, height: screen.height }} /></Pressable>)}
          </ScrollView>
          <Pressable accessibilityRole="button" accessibilityLabel={t("Close")} onPress={() => setFull(null)} style={{ position: "absolute", top: 44, right: 16, width: 48, height: 48, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,.5)" }}><Text style={{ color: colors.onBlue, fontSize: 26 }}>×</Text></Pressable>
        </View>
      </Modal>
    </View>
  );
}

export function EtsyLink({ id }: { id: number }) {
  const { t, colors } = usePrefs();
  return <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(etsyPage(id))} style={{ minHeight: 44, justifyContent: "center" }}><Text style={{ color: colors.blue, fontFamily: font.bold, fontSize: 15 }}>{t("See it on Etsy")} ↗</Text></Pressable>;
}

export function Fact({ name, value }: { name: string; value: string }) {
  const { colors } = usePrefs();
  return (
    <View style={{ flexDirection: "row", gap: 16, justifyContent: "space-between", borderTopWidth: 1, borderColor: colors.rule, paddingVertical: 11 }}>
      <Text style={{ color: colors.muted, fontFamily: font.regular, fontSize: 14 }}>{name}</Text>
      <Text style={{ flex: 1, textAlign: "right", color: colors.ink, fontFamily: font.medium, fontSize: 14, lineHeight: 20 }}>{value}</Text>
    </View>
  );
}
/** A long text, four lines at first. */
export function Long({ children }: { children: string }) {
  const { t, colors } = usePrefs();
  const [open, setOpen] = useState(false);
  return (
    <Pressable accessibilityRole="button" onPress={() => setOpen(!open)}>
      <Text numberOfLines={open ? undefined : 4} style={{ color: colors.ink, fontFamily: font.regular, fontSize: 15, lineHeight: 22 }}>{children}</Text>
      {!open && children.length > 160 && <Text style={{ color: colors.blue, fontFamily: font.bold, fontSize: 15, paddingTop: 6 }}>{t("Read everything")}</Text>}
    </Pressable>
  );
}
export function Tags({ tags }: { tags: string[] }) {
  const { colors } = usePrefs();
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{tags.map((tag) => <Text key={tag} style={{ color: colors.ink, fontFamily: font.medium, fontSize: 13, borderWidth: 1, borderColor: colors.rule, paddingHorizontal: 9, paddingVertical: 5 }}>{tag}</Text>)}</View>;
}

export function ListingSheet({ shop, sheet }: { shop: string; sheet: Sheet }) {
  const { t, colors, locale } = usePrefs();
  const money = (value: number) => new Intl.NumberFormat(locale, { style: "currency", currency: sheet.price?.currency ?? "USD" }).format(value);
  const { price, days } = sheet;
  return (
    <View style={{ gap: 14 }}>
      <Gallery shots={sheet.photos.map((photo) => shopShot(shop, photo))} />
      {price && <Text style={{ color: colors.ink, fontFamily: font.bold, fontSize: 24, letterSpacing: -0.6 }}>{price.from === price.to ? money(price.from) : `${money(price.from)} – ${money(price.to)}`}</Text>}
      <Text selectable style={{ color: colors.ink, fontFamily: font.bold, fontSize: 18, lineHeight: 25 }}>{sheet.title}</Text>
      {sheet.description ? <Long>{sheet.description}</Long> : null}
      {sheet.tags.length > 0 && <Tags tags={sheet.tags} />}
      <View>
        {sheet.options.map((option) => <Fact key={option.name} name={option.name} value={option.values.length > 6 ? `${option.values.slice(0, 5).join(", ")} +${option.values.length - 5}` : option.values.join(", ")} />)}
        {sheet.asks.length > 0 && <Fact name={t("Asked to the buyer")} value={sheet.asks.join(", ")} />}
        {sheet.category && <Fact name={t("Category")} value={sheet.category} />}
        {sheet.section && <Fact name={t("Shop section")} value={sheet.section} />}
        {sheet.shipping && <Fact name={t("Shipping")} value={sheet.shipping} />}
        {days && <Fact name={t("Preparation")} value={days.min === days.max ? t("{count} days", { count: days.min }) : t("{from} to {to} days", { from: days.min, to: days.max })} />}
        {sheet.returns && <Fact name={t("Returns")} value={sheet.returns.yes ? t("{count} days", { count: sheet.returns.days }) : t("Not accepted")} />}
        {sheet.materials.length > 0 && <Fact name={t("Materials")} value={sheet.materials.join(", ")} />}
      </View>
    </View>
  );
}

/** What it was inspired by, next to what was made: the look that tells whether the two are too close. */
export function Compare({ source, made, onOpen }: { source: { id: number; title: string; photo: string | null }; made: string | null; onOpen: () => void }) {
  const { t, colors } = usePrefs();
  const tile = (label: string, uri: string | null) => (
    <View style={{ flex: 1, gap: 6 }}>
      <Label>{label}</Label>
      {uri ? <Image source={{ uri, headers: authHeader() }} resizeMode="cover" style={{ width: "100%", aspectRatio: 1, backgroundColor: "#050A22" }} /> : <View style={{ width: "100%", aspectRatio: 1, backgroundColor: "#050A22" }} />}
    </View>
  );
  return (
    <View style={{ borderWidth: 1, borderColor: colors.rule, backgroundColor: colors.card, padding: 14, gap: 10 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={t("See the original")} onPress={onOpen} style={{ flexDirection: "row", gap: 10 }}>
        {tile(t("The original"), source.photo && marketShot(source.photo))}
        {made ? tile(t("Yours"), made) : <View style={{ flex: 1, justifyContent: "center" }}><Body muted>{source.title}</Body></View>}
      </Pressable>
      {made && <Text numberOfLines={2} style={{ color: colors.muted, fontFamily: font.regular, fontSize: 14, lineHeight: 20 }}>{source.title}</Text>}
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Pressable accessibilityRole="button" onPress={onOpen} style={{ minHeight: 44, justifyContent: "center" }}><Text style={{ color: colors.blue, fontFamily: font.bold, fontSize: 15 }}>{t("See the original")}</Text></Pressable>
        <EtsyLink id={source.id} />
      </View>
    </View>
  );
}
