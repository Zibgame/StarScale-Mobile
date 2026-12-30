// Copy of StarScale/apps/web/src/lib/app-settings-types.ts (the server decides; keep the two the same).
// How a person arranges their phone app: the look, the tabs, the sounds and when alerts may ring. Pure, and the only list of what
// can be set: anything that is not a line of `rules` is refused, from the phone as from an assistant. Nothing here touches money,
// rights, shops, publishing or secrets. The phone app keeps a copy of this file (StarScale-Mobile/lib/settings-rules.ts).

export const THEMES = ["system", "light", "dark"] as const;
export const ACCENTS = ["electric", "night", "sky", "ink"] as const;
export const DENSITIES = ["comfortable", "compact"] as const;
export const MOTIONS = ["full", "calm", "off"] as const;
export const LANGUAGES = ["en", "fr", "es", "de", "it", "pt"] as const;
/** Screens that can be a tab. "More" always comes last and holds the others. */
export const TABS = ["today", "orders", "create", "flows", "insights", "ideas", "sheets", "library", "photos", "cleaner", "billing"] as const;
export const MOST_TABS = 4;
export const CARDS = ["waiting", "sales", "figures", "month", "ship", "products", "shortcuts", "credits"] as const;
export const ALERTS = ["sale", "tracking", "flow", "published"] as const;
export type Alert = (typeof ALERTS)[number];

/** Sounds inside the installed app. */
export const BUILT_IN = ["kaching", "aurora", "pulse", "glass", "drop", "beam", "system", "silent"] as const;
/** Sounds the app installs on the phone when they are chosen, under this fixed number; `like` plays on a phone that has not installed it yet. */
export const EXTRA_SOUNDS = {
  dawn: { id: "50930394031772264b268a992260395a", like: "aurora" },
  marimba: { id: "24ea9734cd6ac14f1bbcd880843bc313", like: "pulse" },
  harp: { id: "bfb0760bc09c4771af4a927fb574ff51", like: "glass" },
  bubble: { id: "6cd0aba80c049d59658feb6be28ecd01", like: "drop" },
  comet: { id: "829766ffa12776a9bc1422feb9547773", like: "beam" },
  bell: { id: "bec40c2f3d7f9f247d497013ebf73dbb", like: "glass" },
  tick: { id: "82b78fca7ad7b517c7baee3b08c19341", like: "drop" },
  bloom: { id: "a9c89e757be5eb8238db5e26ecf4ed13", like: "aurora" },
} as const;
export type ExtraSound = keyof typeof EXTRA_SOUNDS;
export const SOUNDS = [...BUILT_IN, ...(Object.keys(EXTRA_SOUNDS) as ExtraSound[])] as const;

/** What the lines of a sale's notification can hold, in the order the seller gives them. "words": a few words of their own. */
export const NOTICE_FIELDS = ["sale", "amount", "items", "product", "shop", "country", "flag", "order", "words"] as const;
export type NoticeField = (typeof NOTICE_FIELDS)[number];
export const MOST_TITLE = 4, MOST_BODY = 6, MOST_WORDS = 40;
/** The round logo on the left, the picture on the right, and the large one when the notification is opened. "image": the seller's own. */
export const NOTICE_LOGOS = ["app", "image", "photo", "flag"] as const;
export const NOTICE_RIGHTS = ["none", "flag", "photo", "image"] as const;
export const NOTICE_BIGS = ["none", "photo", "image"] as const;
/** How a notification looks. The words are those of a sale; the logo and the colour are worn by every alert. */
export type Notice = {
  title: string[]; body: string[]; words: string; color: string;
  logo: (typeof NOTICE_LOGOS)[number]; right: (typeof NOTICE_RIGHTS)[number]; big: (typeof NOTICE_BIGS)[number];
  /** Pictures the seller added (notice_images), by number. */ logoImage: string | null; rightImage: string | null; bigImage: string | null;
};

/** Which amount the notification of a sale shows: see lib/sale-amount.ts. */
export const AMOUNT_CHOICES = ["paid", "received", "profit"] as const;
export type AmountChoice = (typeof AMOUNT_CHOICES)[number];

export type AlertChoice = { on: boolean; sound: string; vibrate: boolean };
export type AppSettings = {
  theme: (typeof THEMES)[number];
  accent: (typeof ACCENTS)[number];
  density: (typeof DENSITIES)[number];
  motion: (typeof MOTIONS)[number];
  language: (typeof LANGUAGES)[number];
  haptics: boolean;
  /** Small sounds inside the app, when something is done. */
  appSounds: boolean;
  /** Amounts are covered until touched. */
  hideAmounts: boolean;
  tabs: string[];
  /** Cards of the first screen, in order; the ones left out are hidden. */
  cards: string[];
  /** The shop shown when the app opens; null: the last one used. Set on the phone only. */
  startShop: string | null;
  quiet: { on: boolean; from: string; to: string; zone: string };
  alerts: Record<Alert, AlertChoice>;
  notice: Notice;
  saleAmount: AmountChoice;
  saleDot: boolean;
};

export const defaults: AppSettings = {
  theme: "system", accent: "electric", density: "comfortable", motion: "full", language: "en",
  haptics: true, appSounds: false, hideAmounts: false,
  tabs: ["today", "orders", "create", "flows"], cards: ["waiting", "sales", "figures", "month", "ship", "products"], startShop: null,
  quiet: { on: false, from: "22:00", to: "08:00", zone: "UTC" },
  alerts: {
    sale: { on: true, sound: "kaching", vibrate: true },
    tracking: { on: true, sound: "pulse", vibrate: true },
    flow: { on: true, sound: "pulse", vibrate: true },
    // The hour of a scheduled listing is chosen for the buyers: the seller may be asleep.
    published: { on: true, sound: "silent", vibrate: false },
  },
  // What alerts have always looked like: nothing changes for who never opens the designer.
  notice: { title: ["sale", "amount"], body: ["shop", "items"], words: "", color: "#2047FD", logo: "app", right: "none", big: "none", logoImage: null, rightImage: null, bigImage: null },
  saleAmount: "paid",
  saleDot: false,
};

export type Value = string | boolean | null | string[];
type Rule = (value: unknown) => boolean;
const one = (list: readonly string[]): Rule => (value) => typeof value === "string" && list.includes(value);
const yesNo: Rule = (value) => typeof value === "boolean";
const some = (list: readonly string[], least: number, most: number): Rule => (value) =>
  Array.isArray(value) && value.length >= least && value.length <= most && new Set(value).size === value.length && value.every((item) => typeof item === "string" && list.includes(item));
const clock: Rule = (value) => typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
const zone: Rule = (value) => {
  if (typeof value !== "string" || !value || value.length > 64) return false;
  try { new Intl.DateTimeFormat("en", { timeZone: value }); return true; } catch { return false; }
};
/** "device": the seller's own file, kept on the phone. "srv:<number>": a sound of the catalogue of the control room. */
const sound: Rule = (value) => typeof value === "string" && ((SOUNDS as readonly string[]).includes(value) || value === "device" || /^srv:[a-f0-9]{32}$/.test(value));
const shop: Rule = (value) => value === null || (typeof value === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value));

const colour: Rule = (value) => typeof value === "string" && /^#[0-9A-F]{6}$/.test(value);
/** One line, without the signs that turn or hide text. */
const words: Rule = (value) => typeof value === "string" && value.length <= MOST_WORDS && !/[\p{Cc}\u2028-\u202e\u2066-\u2069]/u.test(value);

export const rules: Record<string, Rule> = {
  theme: one(THEMES), accent: one(ACCENTS), density: one(DENSITIES), motion: one(MOTIONS), language: one(LANGUAGES),
  haptics: yesNo, appSounds: yesNo, hideAmounts: yesNo,
  // The first screen stays reachable by a tab.
  tabs: (value) => some(TABS, 1, MOST_TABS)(value) && (value as string[]).includes("today"),
  cards: some(CARDS, 0, CARDS.length), startShop: shop,
  "quiet.on": yesNo, "quiet.from": clock, "quiet.to": clock, "quiet.zone": zone,
  ...Object.fromEntries(ALERTS.flatMap((kind) => [[`alerts.${kind}.on`, yesNo], [`alerts.${kind}.sound`, sound], [`alerts.${kind}.vibrate`, yesNo]])),
  "notice.title": some(NOTICE_FIELDS, 1, MOST_TITLE), "notice.body": some(NOTICE_FIELDS, 0, MOST_BODY), "notice.words": words, "notice.color": colour,
  "notice.logo": one(NOTICE_LOGOS), "notice.right": one(NOTICE_RIGHTS), "notice.big": one(NOTICE_BIGS),
  saleAmount: one(AMOUNT_CHOICES), saleDot: yesNo,
  "notice.logoImage": shop, "notice.rightImage": shop, "notice.bigImage": shop,
};
/** What an assistant may not set: which shop opens, how a notification is drawn, and sounds only the phone can know. */
export const assistantMay = (path: string, value: unknown) => path !== "startShop" && !path.startsWith("notice.") && !(path.endsWith(".sound") && !(SOUNDS as readonly unknown[]).includes(value));

const isPlain = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
/** { quiet: { on: true } } becomes { "quiet.on": true }. */
export function flat(value: unknown, before = ""): Record<string, unknown> {
  if (!isPlain(value)) return {};
  return Object.fromEntries(Object.entries(value).flatMap(([key, item]) => (isPlain(item) ? Object.entries(flat(item, `${before}${key}.`)) : [[`${before}${key}`, item]])));
}
export function read(settings: AppSettings, path: string): Value {
  return path.split(".").reduce<unknown>((at, key) => (at as Record<string, unknown>)?.[key], settings) as Value;
}
export function write(settings: AppSettings, changes: Record<string, unknown>): AppSettings {
  const next = structuredCloneOf(settings);
  for (const [path, value] of Object.entries(changes)) {
    const keys = path.split("."), last = keys.pop()!;
    (keys.reduce<unknown>((at, key) => (at as Record<string, unknown>)[key], next) as Record<string, unknown>)[last] = value;
  }
  return next;
}
const structuredCloneOf = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** What was kept, whatever version wrote it: an unknown or broken line takes its default. */
export function clean(raw: unknown): AppSettings {
  const kept = flat(raw);
  return write(defaults, Object.fromEntries(Object.entries(kept).filter(([path, value]) => Object.hasOwn(rules, path) && rules[path]!(value))));
}

export type Changed = { next: AppSettings; before: Record<string, Value>; after: Record<string, Value> };
/** All or nothing: one wrong line and nothing changes. Throws the path that is wrong. */
export function change(now: AppSettings, asked: unknown, assistant = false): Changed {
  const wanted = Object.entries(flat(asked)), before: Record<string, Value> = {}, after: Record<string, Value> = {};
  for (const [path, value] of wanted) {
    if (!Object.hasOwn(rules, path) || !rules[path]!(value) || (assistant && !assistantMay(path, value))) throw new WrongSetting(path);
    if (JSON.stringify(read(now, path)) === JSON.stringify(value)) continue;
    before[path] = read(now, path);
    after[path] = value as Value;
  }
  return { next: write(now, after), before, after };
}
export class WrongSetting extends Error {
  path: string;
  constructor(path: string) { super(`"${path}" cannot be set to this.`); this.path = path; }
}
/** Takes a change back, except the lines set to something else since. */
export const undoOf = (now: AppSettings, before: Record<string, Value>, after: Record<string, Value>) =>
  Object.fromEntries(Object.entries(before).filter(([path]) => JSON.stringify(read(now, path)) === JSON.stringify(after[path])));

/** Whether alerts keep quiet at this moment, where the seller lives. The night may cross midnight. */
export function isQuiet({ on, from, to, zone }: AppSettings["quiet"], at = new Date()) {
  if (!on || from === to) return false;
  let now: string;
  try { now = new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(at); } catch { return false; }
  return from < to ? now >= from && now < to : now >= from || now < to;
}
