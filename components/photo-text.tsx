import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { Body, Button, Choice, Confirm, Head, Problem, Row } from "@/components/ui";
import type { ApiError } from "@/lib/api";
import { font, usePrefs } from "@/lib/prefs";

/** What one listing asks for its text. What is absent stays as the photo set says. */
export type TextChoice = { show?: "yes" | "no"; by?: "after" | "ai"; says?: "initials" | "name" | "words"; words?: string };
/** What the photo set says by itself. */
export type SetText = { photos: number; by: "after" | "ai"; initials: boolean };
/** The text of a listing already made. `layer`: it can be hidden or shown again. `drawn`: the AI made it part of the photos. */
export type RunText = { kind: "layer" | "drawn"; mixed: boolean; on: boolean; can: boolean; photos: number; change: { show: boolean; done: number; total: number } | null; error: string | null };

const ways = [
  { way: "after", name: "Exact text on top", help: "Laid on the finished photo. You can hide it later." },
  { way: "ai", name: "Drawn by the AI", help: "Painted into the photo. It cannot be removed later." },
  { way: "none", name: "No text", help: "You can still add it once the listing is made." },
] as const;
const contents = [["initials", "Initials"], ["name", "A first name"], ["words", "My own words"]] as const;
/** "My own words" was chosen and nothing is typed yet. */
export const wordless = (choice: TextChoice) => choice.show !== "no" && choice.says === "words" && !choice.words?.trim();

/** With or without a text on the photos, how it is made, and what it says. */
export function TextPick({ set, choice, onChange }: { set: SetText; choice: TextChoice; onChange: (choice: TextChoice) => void }) {
  const { t, colors } = usePrefs();
  if (!set.photos) return null;
  const way = choice.show === "no" ? "none" : choice.by ?? set.by, says = choice.says ?? (set.initials ? "initials" : null);
  return (
    <>
      <Head>{t("Text on the photos")}</Head>
      <Row>{ways.map((item) => <Choice key={item.way} label={t(item.name)} on={way === item.way} onPress={() => onChange(item.way === "none" ? { ...choice, show: "no" } : { ...choice, show: "yes", by: item.way })} />)}</Row>
      <Body muted>{t(ways.find((item) => item.way === way)!.help)}</Body>
      {way !== "none" && <>
        <Row>
          {!set.initials && <Choice label={t("The words of the photo set")} on={says === null} onPress={() => onChange({ ...choice, says: undefined })} />}
          {contents.map(([value, name]) => <Choice key={value} label={t(name)} on={says === value} onPress={() => onChange({ ...choice, says: value })} />)}
        </Row>
        {says === "words" && <TextInput maxLength={40} value={choice.words ?? ""} onChangeText={(words) => onChange({ ...choice, words })} accessibilityLabel={t("My own words")} placeholder={t("For example: Emma")} placeholderTextColor={colors.muted} style={{ minHeight: 52, paddingHorizontal: 14, borderWidth: 1, borderColor: wordless(choice) ? colors.blue : colors.rule, backgroundColor: colors.card, color: colors.ink, fontFamily: font.regular, fontSize: 16 }} />}
      </>}
    </>
  );
}

/** The text of a finished listing, hidden or shown again on all its photos. Free, and only after a second touch that says what changes on Etsy. */
export function TextSwitch({ text, live, onSend }: { text: RunText; live: boolean; onSend: (body: { action: "text"; show: boolean; live: boolean }) => Promise<void> }) {
  const { t, colors } = usePrefs();
  const [sure, setSure] = useState(false), [problem, setProblem] = useState<ApiError | null>(null);
  if (text.kind === "drawn") return <Body muted>{t("The AI drew the text into the photos: it cannot be removed.")}</Body>;
  if (text.change) return (
    <View accessibilityLiveRegion="polite" style={{ borderWidth: 1, borderColor: colors.blue, padding: 16, gap: 4 }}>
      <Text style={{ color: colors.ink, fontFamily: font.bold, fontSize: 17, lineHeight: 23 }}>{text.change.show ? t("Showing the text again…") : t("Removing the text…")}</Text>
      <Body muted>{t("{done} of {total} photos on Etsy", { done: text.change.done, total: text.change.total })}</Body>
    </View>
  );
  const show = !text.on;
  return (
    <View style={{ gap: 10 }}>
      {text.error && <Body style={{ color: colors.danger }}>{text.error}</Body>}
      <Problem error={problem} />
      {text.can ? <Button kind="quiet" label={show ? t("Show the text on the photos") : t("Remove the text from the photos")} onPress={() => { setProblem(null); setSure(true); }} /> : <Body muted>{t("StarScale no longer keeps the version without text of these photos.")}</Body>}
      {text.mixed && <Body muted>{t("The AI drew the text on some photos: those keep it.")}</Body>}
      <Confirm visible={sure} title={show ? t("Show the text again?") : t("Remove the text?")} text={`${live ? t("This listing is on sale. Photos replaced on Etsy now: {count}.", { count: text.photos }) : t("Photos replaced on your Etsy draft: {count}.", { count: text.photos })} ${t("It is free.")}`} action={t("Replace the photos")} onCancel={() => setSure(false)} onConfirm={async () => { try { await onSend({ action: "text", show, live }); } catch (failure) { setProblem(failure as ApiError); } setSure(false); }} />
    </View>
  );
}
