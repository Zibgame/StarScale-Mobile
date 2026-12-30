import * as ImagePicker from "expo-image-picker";
import { useState, type ReactNode } from "react";
import { KeyboardAvoidingView, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppMark, flagUrl, NoticePreview, PARTS, Shot, type NoticeData, type Part } from "@/components/notice";
import { Icon } from "@/components/icons";
import { Order } from "@/components/order";
import { BackBar, Body, Bones, Button, Choice, Failure, Row, Tap } from "@/components/ui";
import { amountFor, drawsNotices, shownAs, syncAlertPrefs, useAlertPrefs } from "@/lib/alertPrefs";
import { api, type ApiError } from "@/lib/api";
import { NOTICE_COLORS, STYLES, styleOf, usesPhoto, type Style } from "@/lib/notice";
import { font, usePrefs } from "@/lib/prefs";
import { MOST_BODY, MOST_TITLE, MOST_WORDS, NOTICE_FIELDS, type Notice, type NoticeField } from "@/lib/settings-rules";
import { fieldNames, partNames, styleNames } from "@/lib/settings-words";
import { useShops } from "@/lib/shops";
import { useData } from "@/lib/useData";

const PATH = "/api/mobile/v1/notice";
type Place = "logo" | "right" | "big";

/** The seller arranges the notification of a sale: it stays in sight at the top and changes with every touch. The site has the same page. */
export default function Designer() {
  const { t, colors, settings, set, sync, buzz, dark: night, gap } = usePrefs();
  const { shop } = useShops();
  const insets = useSafeAreaInsets();
  const design = settings.notice;
  const { prefs } = useAlertPrefs();
  const state = useData<NoticeData>(shop ? `${PATH}?shop=${shop.id}${usesPhoto(design) ? "&photo=1" : ""}` : null);
  // The photo asks for another reading: what was known stays on screen meanwhile.
  const [last, setLast] = useState<{ shop: string; data: NoticeData } | null>(null);
  if (state.data && shop && (last?.data !== state.data || last.shop !== shop.id)) setLast({ shop: shop.id, data: state.data });
  const data = state.data ?? (last?.shop === shop?.id ? last?.data ?? null : null);
  const [part, setPart] = useState<Part>("title"), [open, setOpen] = useState(false), [dark, setDark] = useState(night), [note, setNote] = useState(""), [problem, setProblem] = useState(""), [busy, setBusy] = useState(false);
  const write = (changes: Partial<Notice>) => { setNote(""); setProblem(""); set(Object.fromEntries(Object.entries(changes).map(([key, value]) => [`notice.${key}`, value]))); };
  const show = (next: Part) => { buzz("tick"); setPart(next); if (next === "big") setOpen(true); };
  const failed = (failure: unknown) => setProblem((failure as ApiError).status === 0 ? t("No connection.") : (failure as Error).message);

  async function add(where: Place) {
    const answer = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.9, allowsEditing: where !== "big", aspect: [1, 1] });
    const file = answer.assets?.[0];
    if (answer.canceled || !file) return;
    setBusy(true); setProblem("");
    try {
      const form = new FormData();
      form.append("file", { uri: file.uri, name: "notice.jpg", type: file.mimeType ?? "image/jpeg" } as unknown as Blob);
      const image = await api<{ id: string; url: string }>(PATH, { form });
      await state.refresh();
      write({ [where]: "image", [`${where}Image`]: image.id });
    } catch (failure) { failed(failure); } finally { setBusy(false); }
  }
  async function drop(id: string) {
    try {
      await api(`${PATH}?id=${id}`, { method: "DELETE" });
      write({ ...(design.logoImage === id ? { logo: "app", logoImage: null } : {}), ...(design.rightImage === id ? { right: "none", rightImage: null } : {}), ...(design.bigImage === id ? { big: "none", bigImage: null } : {}) });
      await state.refresh();
    } catch (failure) { failed(failure); }
  }
  async function test() {
    setNote(""); setProblem("");
    try {
      // The design and what this phone can draw go first.
      await sync();
      await syncAlertPrefs(settings);
      const { sent } = await api<{ sent: number }>(PATH, { method: "PUT", body: { shop: shop?.id } });
      if (sent) { buzz("done"); setNote(t("Sent. It arrives in a moment.")); } else setProblem(t("Allow notifications for StarScale in the phone settings."));
    } catch (failure) { failed(failure); }
  }

  const tile = (on: boolean, name: string, inside: ReactNode, onPress: () => void) => (
    <Tap key={name} role="radio" state={{ checked: on }} label={name} onPress={() => { buzz("tick"); onPress(); }} style={{ flex: 1, minHeight: 104, alignItems: "center", justifyContent: "center", gap: 10, borderWidth: on ? 2 : 1, borderColor: on ? colors.blue : colors.rule, backgroundColor: colors.card }}>
      <View style={{ height: 46, justifyContent: "center" }}>{inside}</View><Text numberOfLines={1} style={{ color: on ? colors.blue : colors.ink, fontFamily: font.bold, fontSize: 14 }}>{name}</Text>
    </Tap>
  );
  const nothing = <View style={{ width: 22, height: 2, backgroundColor: colors.ink }} />;
  const own = (where: Place) => {
    const chosen = { logo: design.logoImage, right: design.rightImage, big: design.bigImage }[where];
    return (
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
        {data!.images.map((image) => {
          const on = design[where] === "image" && chosen === image.id;
          return (
            <View key={image.id} style={{ flexDirection: "row", borderWidth: on ? 2 : 1, borderColor: on ? colors.blue : colors.rule }}>
              <Tap role="radio" state={{ checked: on }} label={t("Use this picture")} onPress={() => { buzz("tick"); write({ [where]: "image", [`${where}Image`]: image.id }); }}><Shot uri={image.url} width={60} /></Tap>
              <Tap label={t("Remove the picture")} onPress={() => void drop(image.id)} style={{ width: 44, height: 60, alignItems: "center", justifyContent: "center" }}><Icon name="close" color={colors.muted} size={18} /></Tap>
            </View>
          );
        })}
        <Tap disabled={busy} onPress={() => void add(where)} style={{ minHeight: 60, justifyContent: "center", paddingHorizontal: 18, borderWidth: 1, borderStyle: "dashed", borderColor: colors.muted }}><Text style={{ color: colors.ink, fontFamily: font.bold, fontSize: 15 }}>{busy ? t("Sending…") : `+ ${t("My picture")}`}</Text></Tap>
      </View>
    );
  };
  const editor = (): ReactNode => {
    const photo = (round = 0) => <Shot uri={data!.photo} width={46} round={round} />, flag = (round = 0) => <Shot uri={flagUrl(data!.country)} width={46} round={round} />;
    if (part === "title" || part === "body") return (
      <>
        {design[part].includes("words") && <TextInput value={design.words} onChangeText={(words) => write({ words: words.replace(/[\p{Cc}\u2028-\u202e\u2066-\u2069]/gu, "") })} maxLength={MOST_WORDS} accessibilityLabel={t("Your words")} placeholder={t("Your words")} placeholderTextColor={colors.muted} style={{ minHeight: 54, borderWidth: 1, borderColor: colors.rule, backgroundColor: colors.card, paddingHorizontal: 14, color: colors.ink, fontFamily: font.regular, fontSize: 17 }} />}
        <Order chosen={design[part]} all={NOTICE_FIELDS} most={part === "title" ? MOST_TITLE : MOST_BODY} fixed={part === "title" && design.title.length === 1 ? design.title[0] : undefined} name={(field) => t(fieldNames[field as NoticeField])} onChange={(next) => write({ [part]: next })} />
      </>
    );
    if (part === "logo") return (
      <>
        <View style={{ flexDirection: "row", gap: 8 }}>{tile(design.logo === "app", "StarScale", <AppMark size={46} />, () => write({ logo: "app" }))}{tile(design.logo === "photo", t("The product"), photo(16), () => write({ logo: "photo" }))}{tile(design.logo === "flag", t("Flag"), flag(16), () => write({ logo: "flag" }))}</View>
        {own("logo")}
        {design.logo !== "app" && !drawsNotices && <Body style={{ color: colors.blue }}>{t("Your own logo shows once the new version of the app is on your phone.")}</Body>}
      </>
    );
    if (part === "right") return <><View style={{ flexDirection: "row", gap: 8 }}>{tile(design.right === "none", t("Nothing"), nothing, () => write({ right: "none" }))}{tile(design.right === "flag", t("Flag"), flag(), () => write({ right: "flag" }))}{tile(design.right === "photo", t("The product"), photo(), () => write({ right: "photo" }))}</View>{own("right")}</>;
    if (part === "big") return <><View style={{ flexDirection: "row", gap: 8 }}>{tile(design.big === "none", t("Nothing"), nothing, () => write({ big: "none" }))}{tile(design.big === "photo", t("The product"), photo(), () => write({ big: "photo" }))}</View>{own("big")}</>;
    return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>{NOTICE_COLORS.map((color) => <Tap key={color} role="radio" state={{ checked: design.color === color }} label={color} onPress={() => { buzz("tick"); write({ color }); }} style={{ width: "22.5%", height: 62, backgroundColor: color, borderWidth: design.color === color ? 3 : 1, borderColor: design.color === color ? colors.ink : colors.rule, alignItems: "center", justifyContent: "center" }}>{design.color === color && <Icon name="check" color="#FFFFFF" />}</Tap>)}<Body muted>{t("Some phones, Samsung among them, do not show this colour.")}</Body></View>;
  };
  const style = styleOf(design);
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: colors.bg }}>
      <BackBar title={t("Sale notification")} side={data ? <View style={{ flexDirection: "row" }}>
        <Tap label={t(dark ? "Light" : "Dark")} onPress={() => { buzz("tick"); setDark(!dark); }} style={{ width: 46, height: 46, alignItems: "center", justifyContent: "center" }}><Icon name={dark ? "look" : "moon"} color={colors.ink} size={22} /></Tap>
        <Tap label={t(open ? "Closed" : "Opened")} onPress={() => { buzz("tick"); setOpen(!open); }} style={{ width: 46, height: 46, alignItems: "center", justifyContent: "center" }}><Icon name={open ? "up" : "down"} color={colors.ink} size={22} /></Tap>
      </View> : undefined} />
      {!data ? <View style={{ padding: 20 }}>{state.error ? <Failure error={state.error} retry={() => void state.refresh()} /> : <Bones rows={4} />}</View> : (
        <>
          <NoticePreview design={design} data={shownAs(data, amountFor(prefs, settings, shop?.id), design.title, settings.saleDot)} open={open} dark={dark} part={part} onPart={show} />
          <View accessibilityRole="tablist" style={{ flexDirection: "row", borderBottomWidth: 1, borderColor: colors.rule, paddingHorizontal: 8 }}>
            {PARTS.map((name) => <Tap key={name} role="tab" state={{ selected: part === name }} onPress={() => show(name)} style={{ flexGrow: 1, minHeight: 50, alignItems: "center", justifyContent: "center", paddingHorizontal: 4, borderBottomWidth: 3, borderColor: part === name ? colors.blue : "transparent" }}><Text numberOfLines={1} style={{ color: part === name ? colors.ink : colors.muted, fontFamily: font.bold, fontSize: 13.5 }}>{t(partNames[name])}</Text></Tap>)}
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: gap(18), padding: 20, paddingBottom: 28 }}>
            {editor()}
            <View style={{ borderTopWidth: 1, borderColor: colors.rule, paddingTop: gap(18) }}><Row>{(Object.keys(STYLES) as Style[]).map((name) => <Choice key={name} label={t(styleNames[name])} on={style === name} onPress={() => { const next = STYLES[name]; write({ ...next, title: [...next.title], body: [...next.body] }); setOpen(next.big !== "none"); }} />)}</Row></View>
          </ScrollView>
          <View style={{ gap: 10, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12 + insets.bottom, backgroundColor: colors.card, borderTopWidth: 1, borderColor: colors.rule }}>
            {note ? <Body style={{ color: colors.blue }}>{note}</Body> : null}
            {problem ? <Text accessibilityRole="alert" style={{ color: colors.danger, fontFamily: font.medium, fontSize: 15, lineHeight: 21 }}>{problem}</Text> : null}
            <Button label={t("Send me a test")} onPress={test} />
          </View>
        </>
      )}
    </KeyboardAvoidingView>
  );
}
