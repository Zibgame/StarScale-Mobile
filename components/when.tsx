import { useState } from "react";
import { Text, View } from "react-native";
import { Icon } from "@/components/icons";
import { Body, Button, Choice, Problem, Sheet, Strip, Tap } from "@/components/ui";
import type { ApiError } from "@/lib/api";
import { font, usePrefs } from "@/lib/prefs";

/** A figure with two large keys. */
export function Stepper({ value, label, onDown, onUp }: { value: string; label: string; onDown: () => void; onUp: () => void }) {
  const { colors, buzz } = usePrefs();
  const key = (icon: "down" | "up", act: () => void) => <Tap label={`${label} ${icon === "up" ? "+" : "−"}`} onPress={() => { buzz("tick"); act(); }} style={{ width: 58, height: 58, borderWidth: 1, borderColor: colors.rule, alignItems: "center", justifyContent: "center" }}><Icon name={icon} color={colors.ink} size={22} /></Tap>;
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>{key("down", onDown)}<Text accessibilityLabel={`${label}: ${value}`} style={{ flex: 1, textAlign: "center", color: colors.ink, fontFamily: font.bold, fontSize: 38, letterSpacing: -1.4, fontVariant: ["tabular-nums"] }}>{value}</Text>{key("up", onUp)}</View>;
}

/** A day within a month and a time, on this phone's clock. */
export function When({ visible, title, text, onClose, onDone }: { visible: boolean; title: string; text: string; onClose: () => void; onDone: (at: Date) => Promise<void> }) {
  const { t, locale } = usePrefs();
  const [day, setDay] = useState(1), [minutes, setMinutes] = useState(9 * 60), [problem, setProblem] = useState<ApiError | null>(null);
  const at = new Date(); at.setHours(0, 0, 0, 0); at.setDate(at.getDate() + day); at.setMinutes(minutes);
  const move = (by: number) => setMinutes((now) => (now + by + 1440) % 1440), late = at.getTime() < Date.now() + 120_000;
  const name = (index: number) => { if (index < 2) return index ? t("Tomorrow") : t("Today"); const one = new Date(); one.setDate(one.getDate() + index); return new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short" }).format(one); };
  return (
    <Sheet visible={visible} title={title} onClose={onClose}>
      <Strip>{Array.from({ length: 30 }, (_, index) => <Choice key={index} label={name(index)} on={day === index} onPress={() => setDay(index)} />)}</Strip>
      <Stepper label={t("Time")} value={new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(at)} onDown={() => move(-15)} onUp={() => move(15)} />
      <Strip>{[7, 9, 12, 15, 18, 20, 22].map((hour) => <Choice key={hour} label={new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(new Date(2026, 0, 1, hour))} on={minutes === hour * 60} onPress={() => setMinutes(hour * 60)} />)}</Strip>
      <Body muted>{late ? t("Choose a later time: this one has passed.") : text}</Body>
      <Problem error={problem} />
      <Button label={t("Schedule")} disabled={late} onPress={async () => { setProblem(null); try { await onDone(at); } catch (failure) { setProblem(failure as ApiError); } }} />
    </Sheet>
  );
}
