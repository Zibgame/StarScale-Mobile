import { useRef, useState } from "react";
import { ActivityIndicator, Image, KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Polyline } from "react-native-svg";
import { Body, Button, Choice } from "@/components/ui";
import { authHeader, type ApiError } from "@/lib/api";
import { font, usePrefs } from "@/lib/prefs";

/** What a finger drew on the photo, in shares of it: around what is wrong, or over it. */
type Mark = [number, number][];
/** What can be done with one photo StarScale made for a draft, as the server says it. Credits null: not possible any more. */
export type PhotoRedo = {
  image: number; asset: string; fix: number | null; again: number | null; gone: boolean; versions: string[];
  open: { id: string; state: "making" | "ready" | "failed"; asset: string | null; error: string | null } | null;
};
/** Sends one demand about a photo of the draft, then reads the draft again. */
export type SendRedo = (body: Record<string, unknown>) => Promise<unknown>;
const MARKS_MOST = 12, POINTS_MOST = 120;
const thin = (points: Mark): Mark => (points.length <= POINTS_MOST ? points : Array.from({ length: POINTS_MOST }, (_, index) => points[Math.round((index * (points.length - 1)) / (POINTS_MOST - 1))]!));
const newId = () => "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));

/** Under the photo of a draft: fix it, make it again, or choose between the old one and the new one. The draft changes only on "Use this photo". */
export function RedoBar({ redo, live, uri, shot, looking, onLook, send }: {
  redo: PhotoRedo; /** On sale: the button says that the listing itself changes. */ live: boolean; /** The photo in use. */ uri: string; /** The address of a file of the shop. */ shot: (asset: string) => string;
  /** The version shown in the place of the photo, if any. */ looking: string | null; onLook: (asset: string | null) => void; send: SendRedo;
}) {
  const { t, colors } = usePrefs();
  const [fixing, setFixing] = useState(false), [problem, setProblem] = useState(""), [picked, setPicked] = useState<string | null>(null);
  // The number of the demand: the same until it is seen, so that a second try after a lost answer is never paid twice.
  const number = useRef<string | null>(null);
  const { open } = redo, ready = open?.state === "ready" ? open.asset : null, other = ready ?? picked;
  const priced = (label: string, credits: number | null) => (credits ? `${label} · ${t("{count} credits", { count: credits })}` : label);
  const press = async (work: () => Promise<unknown>) => {
    setProblem("");
    try { await work(); return true; } catch (failure) {
      const { status, message } = failure as ApiError;
      setProblem(status === 0 ? t("No connection.") : message);
      return false;
    }
  };
  const ask = async (how: "fix" | "again", say: string, marks: Mark[]) => {
    if (!number.current || number.current === open?.id) number.current = newId();
    const sent = await press(() => send({ action: "redo_photo", redo: number.current, image: redo.image, how, say: say.trim(), marks, agreed: redo[how] }));
    if (sent) { number.current = null; setFixing(false); }
  };
  const leave = () => { setPicked(null); onLook(null); };
  const says = problem ? <Text accessibilityRole="alert" style={{ color: colors.danger, fontFamily: font.medium, fontSize: 15, lineHeight: 21 }}>{problem}</Text> : null;

  if (redo.gone) return <Body muted>{t("StarScale no longer keeps this photo: it cannot be fixed here.")}</Body>;
  if (open?.state === "making")
    return <View accessibilityLiveRegion="polite" style={{ flexDirection: "row", gap: 12, alignItems: "center", minHeight: 52 }}><ActivityIndicator color={colors.blue} /><View style={{ flex: 1 }}><Text style={{ color: colors.ink, fontFamily: font.bold, fontSize: 16 }}>{t("Making the new photo…")}</Text><Body muted>{t("You can close the app. It goes on without you.")}</Body></View></View>;
  if (other)
    return (
      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Choice label={t("Before")} on={looking === null} onPress={() => onLook(null)} />
          <Choice label={t("After")} on={looking !== null} onPress={() => onLook(other)} />
        </View>
        {says}
        <Button label={live ? t("Republish with this photo") : ready ? t("Use this photo") : t("Use this version")} onPress={async () => { if (await press(() => send({ action: "use_photo", image: redo.image, asset: other, live }))) leave(); }} />
        <Button label={ready ? t("Keep the old one") : t("Cancel")} kind="quiet" onPress={async () => { if (!ready) leave(); else if (await press(() => send({ action: "keep_photo", redo: open!.id }))) leave(); }} />
        {live && <Body muted>{t("Your listing changes on Etsy right away, at no cost.")}</Body>}
      </View>
    );
  return (
    <View style={{ gap: 10 }}>
      {open?.error ? <Text accessibilityRole="alert" style={{ color: colors.danger, fontFamily: font.medium, fontSize: 15, lineHeight: 21 }}>{open.error}</Text> : null}
      {!fixing && says}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        <View style={{ flexGrow: 1 }}><Button label={t("Fix")} kind="quiet" onPress={() => { setProblem(""); setFixing(true); }} /></View>
        {redo.again !== null && <View style={{ flexGrow: 1 }}><Button label={priced(t("Regenerate"), redo.again)} kind="quiet" onPress={() => ask("again", "", [])} /></View>}
      </View>
      {redo.versions.length > 0 && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Text style={{ color: colors.muted, fontFamily: font.regular, fontSize: 14 }}>{t("Other versions")}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {redo.versions.map((asset, index) => (
              <Pressable key={asset} accessibilityRole="imagebutton" accessibilityLabel={t("Version {number}", { number: redo.versions.length - index })} onPress={() => { setProblem(""); setPicked(asset); onLook(asset); }}>
                <Image source={{ uri: shot(asset).replace("&large=1", ""), headers: authHeader() }} style={{ width: 48, height: 48, backgroundColor: "#050A22" }} />
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}
      {fixing && <Fixing uri={uri} problem={problem} fix={priced(t("Fix this photo"), redo.fix)} again={redo.again === null ? null : priced(t("Regenerate with this remark"), redo.again)} onClose={() => setFixing(false)} onSend={ask} />}
    </View>
  );
}

/** The photo on the whole screen, still, to draw on with a finger; below, what is wrong in words. */
function Fixing({ uri, problem, fix, again, onClose, onSend }: { uri: string; problem: string; fix: string; again: string | null; onClose: () => void; onSend: (how: "fix" | "again", say: string, marks: Mark[]) => Promise<void> }) {
  const { t, colors } = usePrefs();
  const screen = useWindowDimensions(), insets = useSafeAreaInsets(), side = Math.min(screen.width, screen.height * 0.5);
  const [say, setSay] = useState(""), [marks, setMarks] = useState<Mark[]>([]), [line, setLine] = useState<Mark>([]), [shape, setShape] = useState(1);
  // The photo is shown whole in a square: what is left on two sides is not part of it.
  const wide = side * Math.min(1, shape), high = side * Math.min(1, 1 / shape);
  const now = useRef({ line: [] as Mark, start: [0, 0], wide, high, count: 0 });
  Object.assign(now.current, { wide, high, count: marks.length });
  const share = (value: number, of: number) => Math.min(1, Math.max(0, value / of));
  const hand = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => now.current.count < MARKS_MOST,
    onMoveShouldSetPanResponder: () => now.current.count < MARKS_MOST,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: ({ nativeEvent }) => {
      const it = now.current;
      it.start = [nativeEvent.locationX, nativeEvent.locationY];
      it.line = [[share(it.start[0]!, it.wide), share(it.start[1]!, it.high)]];
      setLine(it.line);
    },
    onPanResponderMove: (_, { dx, dy }) => {
      const it = now.current;
      it.line = [...it.line, [share(it.start[0]! + dx, it.wide), share(it.start[1]! + dy, it.high)]];
      setLine(it.line);
    },
    onPanResponderRelease: () => { const done = thin(now.current.line); setMarks((before) => [...before, done]); setLine([]); },
    onPanResponderTerminate: () => setLine([]),
  })).current;
  const drawn = line.length ? [...marks, line] : marks;
  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <ScrollView keyboardShouldPersistTaps="handled" scrollEnabled={!line.length} contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom + 20 }}>
          <View style={{ width: "100%", height: side, alignItems: "center", justifyContent: "center", backgroundColor: "#050A22" }}>
            <View {...hand.panHandlers} accessibilityLabel={t("Circle what is wrong")} style={{ width: wide, height: high }}>
              <View pointerEvents="none" style={{ width: wide, height: high }}>
                <Image source={{ uri, headers: authHeader() }} onLoad={({ nativeEvent }) => { const size = nativeEvent.source; if (size?.width && size.height) setShape(size.width / size.height); }} resizeMode="contain" style={{ width: wide, height: high }} />
                <Svg width={wide} height={high} style={{ position: "absolute", top: 0, left: 0 }}>
                  {drawn.flatMap((mark, index) => ["#F3F1EB", "#FF00C8"].map((color, layer) => {
                    const points = (mark.length > 1 ? mark : [mark[0]!, mark[0]!]).map(([x, y], place) => `${x * wide + (mark.length > 1 ? 0 : place)},${y * high}`).join(" ");
                    return <Polyline key={`${index}-${layer}`} points={points} fill="none" stroke={color} strokeWidth={layer ? 4 : 7} strokeLinecap="round" strokeLinejoin="round" />;
                  }))}
                </Svg>
              </View>
            </View>
            {!drawn.length && <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: "rgba(5,10,34,.85)", padding: 11 }}><Text style={{ color: "#fff", textAlign: "center", fontFamily: font.bold, fontSize: 15 }}>{t("Circle what is wrong")}</Text></View>}
          </View>
          <View style={{ padding: 20, paddingTop: 8, gap: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 44 }}>
              <Text style={{ flex: 1, color: colors.ink, fontFamily: font.bold, fontSize: 17 }}>{t("What should be fixed?")}</Text>
              {marks.length > 0 && <Pressable accessibilityRole="button" onPress={() => setMarks(marks.slice(0, -1))} style={{ minHeight: 44, justifyContent: "center", paddingLeft: 16 }}><Text style={{ color: colors.blue, fontFamily: font.bold, fontSize: 15 }}>{t("Undo")}</Text></Pressable>}
            </View>
            <TextInput multiline maxLength={1000} value={say} onChangeText={setSay} accessibilityLabel={t("What should be fixed?")} style={{ minHeight: 88, textAlignVertical: "top", borderWidth: 1, borderColor: colors.rule, backgroundColor: colors.card, padding: 12, color: colors.ink, fontFamily: font.regular, fontSize: 17, lineHeight: 24 }} />
            {problem ? <Text accessibilityRole="alert" style={{ color: colors.danger, fontFamily: font.medium, fontSize: 15, lineHeight: 21 }}>{problem}</Text> : null}
            <Button label={fix} disabled={!say.trim()} onPress={() => onSend("fix", say, marks)} />
            {again && <Button label={again} kind="quiet" disabled={!say.trim()} onPress={() => onSend("again", say, [])} />}
            <Button label={t("Cancel")} kind="quiet" onPress={onClose} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}
