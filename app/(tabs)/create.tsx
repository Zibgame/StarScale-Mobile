import { count as written } from "@/lib/i18n";
import * as ImagePicker from "expo-image-picker";
import { useIsFocused, useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState, type ReactNode } from "react";
import { Image, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from "react-native";
import { listingsPath, ShopShot, stateWords, type CreateHome, type ListingView } from "@/components/create";
import { etsyPage, marketShot } from "@/components/listing";
import { TextPick, wordless, type TextChoice } from "@/components/photo-text";
import { Icon } from "@/components/icons";
import { Body, Bones, Button, Choice, Empty, Failure, Head, Page, Strip, Tap, Title } from "@/components/ui";
import { chime } from "@/lib/alerts";
import { api, authHeader, type ApiError } from "@/lib/api";
import { known } from "@/lib/ideas";
import { font, usePrefs } from "@/lib/prefs";
import { useShops, type Shop } from "@/lib/shops";
import { useData } from "@/lib/useData";
import { uuid } from "@/lib/uuid";

function Pick({ label, on, onPress, children, name }: { label: string; on: boolean; onPress: () => void; children: ReactNode; /** Written under the picture. */ name?: string }) {
  const { colors, buzz } = usePrefs();
  return (
    <Tap role="radio" label={label} state={{ checked: on }} onPress={() => { buzz("tick"); onPress(); }} style={{ width: 132, gap: 8 }}>
      <View style={{ width: 132, height: 132, borderWidth: 3, borderColor: on ? colors.blue : "transparent" }}>
        {children}
        {on && <View style={{ position: "absolute", top: 0, right: 0, width: 28, height: 28, alignItems: "center", justifyContent: "center", backgroundColor: colors.blue }}><Icon name="check" color={colors.onBlue} size={18} /></View>}
      </View>
      {name ? <Text numberOfLines={2} style={{ color: colors.ink, fontFamily: on ? font.bold : font.medium, fontSize: 14, lineHeight: 18 }}>{name}</Text> : null}
    </Tap>
  );
}

/** A design, a template, one button that says its price. The template brings the rest; it ends with an Etsy draft. */
export default function Create() {
  const params = useLocalSearchParams<{ shop?: string; product?: string }>();
  const { shops, shop: active } = useShops();
  const shop = params.shop ? shops.find((item) => item.id === params.shop) : active;
  // Everything chosen belongs to one shop: another shop starts from nothing.
  return shop ? <Form key={shop.id} shop={shop} product={Number(params.product) || null} /> : <Page><Bones /></Page>;
}

function Form({ shop, product }: { shop: Shop; product: number | null }) {
  const { t, locale, colors, gap, settings, buzz } = usePrefs();
  const router = useRouter();
  const focused = useIsFocused();
  const state = useData<CreateHome>(listingsPath(shop.id), focused ? 20_000 : 0), data = state.data;
  const [asset, setAsset] = useState<string | null>(null);
  const [file, setFile] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [asked, setAsked] = useState<string | null>(null);
  const [chosenSet, setChosenSet] = useState<string | null>(null);
  const [level, setLevel] = useState<"standard" | "best">("standard");
  const [note, setNote] = useState("");
  const [words, setWords] = useState<TextChoice>({});
  const [inspired, setInspired] = useState(product !== null);
  const [problem, setProblem] = useState<ApiError | null>(null);
  // Kept between two tries: a second touch after a lost answer is the same listing, not a second one. A new choice is a new listing.
  const number = useRef(uuid());
  const changed = () => { number.current = uuid(); setProblem(null); };

  const template = data?.templates.find((item) => item.id === asked) ?? data?.templates[0] ?? null;
  const set = data?.sets.find((item) => item.id === chosenSet) ?? data?.sets.find((item) => item.id === template?.photoSet) ?? null;
  const writes = template ? !template.keepsTexts : false;
  const price = (set?.credits ?? 0) + (writes ? data?.texts[level] ?? 0 : 0);
  const short = data?.balance != null && price > data.balance;
  const idea = product ? known(product) : null;

  async function pick() {
    const answer = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 1 });
    if (answer.canceled || !answer.assets[0]) return;
    setFile(answer.assets[0]); setAsset(null); changed();
  }
  async function start() {
    if (!template || !set || (!asset && !file)) return;
    setProblem(null);
    try {
      let texture = asset;
      if (!texture && file) {
        const form = new FormData();
        form.append("shop", shop.id); form.append("action", "upload");
        form.append("file", { uri: file.uri, name: file.fileName ?? "design.jpg", type: file.mimeType ?? "image/jpeg" } as unknown as Blob);
        texture = (await api<{ id: string }>("/api/mobile/v1/ai", { form })).id;
        // Sent once: a second try starts from the file already in the shop.
        setAsset(texture);
      }
      const run = await api<ListingView>("/api/mobile/v1/listings", { body: { action: "start", shop: shop.id, id: number.current, template: template.id, texture, photoSet: set.id, ...(set.text?.photos ? { text: words } : {}), level, note: note.trim(), link: product && inspired ? etsyPage(product) : "", agreed: price } });
      number.current = uuid();
      setAsset(null); setFile(null); setNote("");
      buzz("done"); chime(settings, "go");
      router.push({ pathname: "/listing", params: { shop: shop.id, run: run.id } });
      void state.refresh();
    } catch (failure) {
      setProblem(failure as ApiError);
      if ((failure as ApiError).status === 409) void state.refresh();
    }
  }

  const ready = Boolean(template && set && (asset || file)) && !(set?.text?.photos && wordless(words));
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <Page refresh={state.refresh} footer={template ? (
        <View style={{ gap: 8 }}>
          {problem && <Text accessibilityRole="alert" style={{ color: colors.danger, fontFamily: font.medium, fontSize: 15, lineHeight: 21 }}>{problem.status === 0 ? t("No connection.") : problem.message}</Text>}
          {short && <Text style={{ color: colors.danger, fontFamily: font.bold, fontSize: 15 }}>{t("Not enough credits. Add some on starscale.app.")}</Text>}
          <Button label={!asset && !file ? t("Choose a design") : !set ? t("Choose a photo set") : price ? t("Create · {count} credits", { count: price }) : t("Create")} disabled={short || (Boolean(asset || file) && !ready)} onPress={asset || file ? start : pick} />
          <Text style={{ color: colors.muted, fontFamily: font.regular, fontSize: 13, textAlign: "center" }}>{data?.balance != null ? `${t("Balance: {count} credits.", { count: written(locale, data.balance) })} ` : ""}{t("You get a draft. Nothing goes on sale.")}</Text>
        </View>
      ) : undefined}>
        <Title>{t("New listing")}</Title>
        {state.error && !data && <Failure error={state.error} retry={() => void state.refresh()} />}
        {!data && !state.error && <Bones rows={3} height={132} />}
        {data && !template && <Empty text={t("{shop} has no template yet. Make one on starscale.app, AI Listings, then each listing only needs a design.", { shop: shop.name })} />}
        {data && template && (
          <>
            {product !== null && (
              <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: inspired }} onPress={() => { setInspired(!inspired); changed(); }} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 64, backgroundColor: colors.card, borderWidth: 1, borderColor: inspired ? colors.blue : colors.rule, paddingRight: 14 }}>
                {idea?.photo ? <Image source={{ uri: marketShot(idea.photo), headers: authHeader() }} style={{ width: 64, height: 64 }} /> : <View style={{ width: 64, height: 64, backgroundColor: "#050A22" }} />}
                <Text style={{ flex: 1, color: colors.ink, fontFamily: font.medium, fontSize: 15, lineHeight: 20 }}>{t("Texts inspired by this product")}</Text>
                <View style={{ width: 26, height: 26, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: inspired ? colors.blue : colors.muted, backgroundColor: inspired ? colors.blue : "transparent" }}>{inspired && <Icon name="check" color={colors.onBlue} size={18} />}</View>
              </Pressable>
            )}
            <Head>{t("Your design")}</Head>
            <Strip>
              <Pick label={t("From your phone")} name={t("From your phone")} on={file !== null} onPress={() => void pick()}>
                {file ? <Image source={{ uri: file.uri }} style={{ flex: 1 }} /> : <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.blue }}><Icon name="create" color={colors.onBlue} size={40} /></View>}
              </Pick>
              {data.designs.map((design, index) => <Pick key={design} label={t("Image {count}", { count: index + 1 })} on={!file && asset === design} onPress={() => { setAsset(design); setFile(null); changed(); }}><ShopShot shop={shop.id} asset={design} style={{ flex: 1 }} /></Pick>)}
            </Strip>
            <Head>{t("Template")}</Head>
            <Strip>{data.templates.map((item) => <Pick key={item.id} label={item.name || t("No name")} name={item.name || t("No name")} on={template.id === item.id} onPress={() => { setAsked(item.id); setChosenSet(null); changed(); }}><ShopShot shop={shop.id} kept={item.cover} style={{ flex: 1 }} /></Pick>)}</Strip>
            {(data.sets.length > 1 || !set) && data.sets.length > 0 && <>
              <Head>{t("Photo set")}</Head>
              <Strip>{data.sets.map((item) => <Choice key={item.id} label={`${item.name} · ${t("{count} photos", { count: item.photos })}`} on={set?.id === item.id} onPress={() => { setChosenSet(item.id); changed(); }} />)}</Strip>
            </>}
            {data.sets.length === 0 && <Body muted>{t("This shop has no photo set yet. Build one on starscale.app, AI Listings.")}</Body>}
            {set?.text && <TextPick set={template.textBy ? { ...set.text, by: template.textBy } : set.text} choice={words} onChange={(next) => { setWords(next); changed(); }} />}
            {writes && <>
              <Head>{t("Title, description, tags")}</Head>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                <Choice label={data.texts.standard ? `${t("Standard")} · ${data.texts.standard}` : t("Standard")} on={level === "standard"} onPress={() => { setLevel("standard"); changed(); }} />
                <Choice label={data.texts.best ? `${t("Best quality")} · ${data.texts.best}` : t("Best quality")} on={level === "best"} onPress={() => { setLevel("best"); changed(); }} />
              </View>
              <TextInput multiline maxLength={600} value={note} onChangeText={(value) => { setNote(value); changed(); }} accessibilityLabel={t("Something to say about it? (optional)")} placeholder={t("Something to say about it? (optional)")} placeholderTextColor={colors.muted} style={{ minHeight: 84, textAlignVertical: "top", padding: 14, borderWidth: 1, borderColor: colors.rule, backgroundColor: colors.card, color: colors.ink, fontFamily: font.regular, fontSize: 16, lineHeight: 22 }} />
            </>}
          </>
        )}
        {data && data.runs.length > 0 && <>
          <Head side={t("See all listings")} onSide={() => router.navigate("/library")}>{t("Your last listings")}</Head>
          <View>{data.runs.map((run) => (
            <Tap key={run.id} sink={0.985} onPress={() => router.push({ pathname: "/listing", params: { shop: shop.id, run: run.id } })} style={{ flexDirection: "row", alignItems: "center", gap: 14, minHeight: gap(80), borderTopWidth: 1, borderColor: colors.rule }}>
              <ShopShot shop={shop.id} asset={run.cover} style={{ width: 60, height: 60 }} />
              <View style={{ flex: 1, gap: 3 }}>
                <Text numberOfLines={1} style={{ color: colors.ink, fontFamily: font.bold, fontSize: 16 }}>{run.title || t("New listing")}</Text>
                <Text style={{ color: run.gone || run.off ? colors.muted : run.published ? colors.ok : run.state === "failed" ? colors.danger : run.state === "done" ? colors.blue : colors.muted, fontFamily: font.medium, fontSize: 14 }}>{stateWords(run, t)}</Text>
              </View>
              <Icon name="next" color={colors.muted} size={18} />
            </Tap>
          ))}</View>
        </>}
      </Page>
    </KeyboardAvoidingView>
  );
}
