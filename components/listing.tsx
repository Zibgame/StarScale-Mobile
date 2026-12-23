import { useRef, useState, type ComponentRef } from "react";
import { ActivityIndicator, Image, Linking, Modal, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { RedoBar, type PhotoRedo, type SendRedo } from "@/components/photo-redo";
import { Body, Label } from "@/components/ui";
import { authHeader, type ApiError } from "@/lib/api";
import { API } from "@/lib/config";
import { font, usePrefs } from "@/lib/prefs";

/** A file of the shop (`asset`) or one its template keeps (`kept`); `image` is its number on the Etsy draft. */
export type SheetPhoto = ({ asset: string } | { kept: string }) & { image?: number; /** Only for a photo StarScale made for this listing. */ redo?: PhotoRedo };
/** The whole listing, as a buyer will find it. */
export type Sheet = {
  title: string; description: string; tags: string[]; photos: SheetPhoto[];
  price: { from: number; to: number; currency: string } | null; options: { name: string; values: string[] }[]; asks: string[];
  category: string | null; section: string | null; shipping: string | null; days: { min: number; max: number } | null; returns: { yes: boolean; days: number } | null; materials: string[];
};
export const etsyPage = (id: number) => `https://www.etsy.com/listing/${id}`;
/** A public Etsy photo, passed on by StarScale: the phone never talks to Etsy itself. */
export const marketShot = (path: string) => `${API}/api/mobile/v1/ideas?photo=${encodeURIComponent(path.replace("https://i.etsystatic.com/", ""))}`;
export const shopShot = (shop: string, photo: SheetPhoto) => `${API}/api/mobile/v1/flows?shop=${shop}&${"asset" in photo ? `asset=${photo.asset}&large=1` : `kept=${photo.kept}`}`;

/** Photos to swipe, one at a time; a touch shows one on the whole screen. `onRemove` gives, for a photo that can leave, what takes it off: the bin asks once more first. */
export function Gallery({ shots, height, onRemove, onAt }: { shots: string[]; height?: number; /** The photo in view changed. */ onAt?: (index: number) => void; onRemove?: (index: number) => (() => Promise<unknown>) | null }) {
  const { t, colors } = usePrefs();
  const screen = useWindowDimensions(), width = screen.width - 40, tall = height ?? width;
  const [at, setAt] = useState(0), [full, setFull] = useState<number | null>(null);
  // The photo the bin was touched on: a swipe to another one is a no.
  const [sure, setSure] = useState<string | null>(null), [leaving, setLeaving] = useState(false), [refused, setRefused] = useState("");
  const strip = useRef<ComponentRef<typeof ScrollView>>(null), lock = useRef(false);
  if (!shots.length) return null;
  const now = Math.min(at, shots.length - 1), remove = onRemove?.(now) ?? null, asking = sure === shots[now];
  async function bin() {
    if (!remove || lock.current) return;
    setRefused("");
    if (!asking) return setSure(shots[now]!);
    lock.current = true;
    setLeaving(true);
    try {
      await remove();
      const next = Math.min(now, shots.length - 2);
      setAt(next);
      onAt?.(next);
      strip.current?.scrollTo({ x: next * width, animated: false });
    } catch (failure) {
      const { status, message } = failure as ApiError;
      setRefused(status === 0 ? t("No connection.") : message);
    } finally {
      lock.current = false;
      setLeaving(false);
      setSure(null);
    }
  }
  const page = (x: number, wide: number) => Math.min(shots.length - 1, Math.max(0, Math.round(x / wide)));
  return (
    <View>
      <ScrollView ref={strip} scrollEnabled={!leaving} horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={64} onScroll={(event) => { const next = page(event.nativeEvent.contentOffset.x, width); if (next !== now) { setSure(null); onAt?.(next); } setAt(next); }} style={{ width, height: tall, backgroundColor: "#050A22" }}>
        {shots.map((uri, index) => (
          <Pressable key={uri} accessibilityRole="imagebutton" accessibilityLabel={t("Image {count}", { count: index + 1 })} onPress={() => setFull(index)}>
            {/* Only what is near is loaded: a listing can hold twenty photos. */}
            {Math.abs(index - now) < 3 ? <Image source={{ uri, headers: authHeader() }} resizeMode="contain" style={{ width, height: tall }} /> : <View style={{ width, height: tall }} />}
          </Pressable>
        ))}
      </ScrollView>
      {shots.length > 1 && <View pointerEvents="none" style={{ position: "absolute", right: 10, top: tall - 36, backgroundColor: "rgba(5,10,34,.8)", paddingHorizontal: 10, paddingVertical: 4 }}><Text style={{ color: "#fff", fontFamily: font.bold, fontSize: 13 }}>{now + 1} / {shots.length}</Text></View>}
      {remove && (
        <Pressable accessibilityRole="button" accessibilityLabel={t("Remove this photo")} accessibilityState={{ disabled: leaving, busy: leaving }} disabled={leaving} onPress={() => void bin()} style={({ pressed }) => ({ position: "absolute", top: 0, right: 0, minWidth: 48, height: 48, paddingHorizontal: 13, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", backgroundColor: asking ? "#C4232B" : "rgba(5,10,34,.8)", opacity: pressed ? 0.85 : 1 })}>
          {leaving ? <ActivityIndicator color="#fff" /> : <Svg width={22} height={22} viewBox="0 0 24 24"><Path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" fill="none" stroke="#fff" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" /></Svg>}
          {asking && <Text style={{ color: "#fff", fontFamily: font.bold, fontSize: 15 }}>{t("Remove this photo")}</Text>}
        </Pressable>
      )}
      {refused ? <Text accessibilityRole="alert" style={{ color: colors.danger, fontFamily: font.medium, fontSize: 15, lineHeight: 21, paddingTop: 10 }}>{refused}</Text> : null}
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

/** `onRemove` takes one photo off the draft, by its Etsy number; without it the photos are only looked at. `onRedo`: a photo can be fixed or made again. */
export function ListingSheet({ shop, sheet, live = false, onRemove, onRedo }: { shop: string; sheet: Sheet; /** Already on sale. */ live?: boolean; onRedo?: SendRedo; onRemove?: (image: number) => Promise<unknown> }) {
  const { t, colors, locale } = usePrefs();
  const money = (value: number) => new Intl.NumberFormat(locale, { style: "currency", currency: sheet.price?.currency ?? "USD" }).format(value);
  const { price, days } = sheet;
  // A photo taken off leaves at once: the draft is read again behind it.
  const [gone, setGone] = useState<number[]>([]);
  const photos = sheet.photos.filter((photo) => !photo.image || !gone.includes(photo.image));
  // Another version looked at in the place of a photo. A new one that is ready shows by itself, once.
  const [at, setAt] = useState(0), [look, setLook] = useState<Record<string, string | null>>({});
  const looked = (photo: SheetPhoto) => { const { redo } = photo; return redo && onRedo ? look[redo.open?.id ?? redo.asset] ?? (redo.open && redo.open.id in look ? null : redo.open?.asset ?? null) : null; };
  const current = photos[Math.min(at, photos.length - 1)], redo = onRedo ? current?.redo : undefined;
  const removal = (index: number) => {
    const image = photos[index]?.image, state = photos[index]?.redo?.open?.state;
    // While a new one is being made or chosen, the bin is away.
    if (state === "making" || state === "ready" || (photos[index] && looked(photos[index]!))) return null;
    return onRemove && image && photos.length > 1 ? async () => { await onRemove(image); setGone((before) => [...before, image]); } : null;
  };
  return (
    <View style={{ gap: 14 }}>
      <Gallery shots={photos.map((photo) => { const version = looked(photo); return shopShot(shop, version ? { asset: version } : photo); })} onRemove={removal} onAt={setAt} />
      {redo && current && <RedoBar key={redo.image} redo={redo} live={live} uri={shopShot(shop, current)} shot={(asset) => shopShot(shop, { asset })} looking={looked(current)} onLook={(asset) => setLook((before) => ({ ...before, [redo.open?.id ?? redo.asset]: asset }))} send={onRedo!} />}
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
