// How each setting is called on screen: in the settings, in their search, and when an assistant changed one.
import { localeNames, type Locale } from "./i18n";
import { places, type Place } from "./places";
import type { Style } from "./notice";
import type { NoticeField, Value } from "./settings-rules";

export const cardNames: Record<string, string> = { waiting: "Waiting for your OK", sales: "Sales curve", figures: "Figures", month: "End of the month", ship: "Orders to ship", products: "Best sellers", shortcuts: "Shortcuts", credits: "Credits" };
export const accentNames = { electric: "Electric blue", night: "Night blue", sky: "Sky", ink: "Ink" } as const;
export const alertNames = { sale: "New sale", tracking: "Tracking numbers", flow: "StarFlow", published: "Scheduled listing on sale" } as const;
export const soundNames: Record<string, string> = { kaching: "Ka-ching", aurora: "Aurora", pulse: "Pulse", glass: "Glass", drop: "Drop", beam: "Beam", dawn: "Dawn", marimba: "Marimba", harp: "Harp", bubble: "Bubble", comet: "Comet", bell: "Bell", tick: "Tick", bloom: "Bloom", system: "System sound", silent: "Silent", device: "My own sound" };
export const fieldNames: Record<NoticeField, string> = { sale: "New sale", amount: "Amount", items: "Number of items", product: "The product", shop: "Shop", country: "Country", flag: "Flag", order: "Order number", words: "Your words" };
/** The pieces of a notification that can be touched. */
export const partNames = { logo: "Logo", title: "Title", body: "Text", right: "Right", big: "Picture", color: "Colour" } as const;
export const styleNames: Record<Style, string> = { classic: "Classic", country: "Country", product: "The product", person: "Portrait" };
const values: Record<string, string> = { system: "System", light: "Light", dark: "Dark", comfortable: "Airy", compact: "Compact", full: "Full", calm: "Calm", off: "Off" };
export const settingNames: Record<string, string> = { theme: "Theme", accent: "Colour", density: "Spacing", motion: "Motion", language: "Language", haptics: "Vibration under the finger", appSounds: "Sounds inside the app", hideAmounts: "Hide amounts", tabs: "Tabs", cards: "Home cards", startShop: "Shop at opening", "quiet.on": "Quiet hours", "quiet.from": "From", "quiet.to": "Until", "quiet.zone": "Time zone" };

type T = (text: string, params?: Record<string, string | number>) => string;
/** "Theme: Dark". */
export function settingWords(path: string, value: Value, t: T) {
  const alert = path.match(/^alerts\.(\w+)\.(on|sound|vibrate)$/);
  const name = alert ? `${t(alertNames[alert[1] as keyof typeof alertNames])}${alert[2] === "vibrate" ? `, ${t("vibration")}` : ""}` : t(settingNames[path] ?? path);
  const say = typeof value === "boolean" ? t(value ? "On" : "Off") : Array.isArray(value) ? value.map((item) => t(path === "tabs" ? places[item as Place]?.name ?? item : cardNames[item] ?? item)).join(", ") : value === null ? "—"
    : path === "language" ? localeNames[value as Locale] : path === "accent" ? t(accentNames[value as keyof typeof accentNames]) : alert?.[2] === "sound" ? t(soundNames[value] ?? "Catalogue sound") : t(values[value] ?? value);
  return t("{name}: {value}", { name, value: say });
}
