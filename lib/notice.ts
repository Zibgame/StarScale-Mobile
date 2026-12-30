// Copy of StarScale/apps/web/src/lib/notice.ts (keep the two the same).
// What a sale's notification says and shows, from the seller's design. Pure: the site and the phone draw their preview with it, and the
// server writes the real one with it. The phone app keeps a copy of this file (StarScale-Mobile/lib/notice.ts).
import { defaults, NOTICE_FIELDS, type Notice, type NoticeField } from "./settings-rules";

/** Each field written in the seller's language; an empty one is left out. */
export type Parts = Record<NoticeField, string>;
/** A sale, as far as a notification may tell it: never who bought. */
export type Sold = { amount: string; items: number; product: string; shop: string; country: string | null; order: string };

const said: Record<string, { sale: string; one: string; many: string }> = {
  en: { sale: "New sale", one: "1 item", many: "items" }, fr: { sale: "Nouvelle vente", one: "1 article", many: "articles" }, es: { sale: "Nueva venta", one: "1 artículo", many: "artículos" },
  de: { sale: "Neuer Verkauf", one: "1 Artikel", many: "Artikel" }, it: { sale: "Nuova vendita", one: "1 articolo", many: "articoli" }, pt: { sale: "Nova venda", one: "1 artigo", many: "artigos" },
};
/** Etsy titles run long: what comes before the first comma or bar names the product. */
export function shortTitle(title: string, most = 42) {
  const first = title.split(/\s*[,|•–—]\s*|\s+-\s+/)[0]!.trim(), kept = first.length >= 8 ? first : title.trim(), letters = [...kept];
  return letters.length > most ? `${letters.slice(0, most - 1).join("").trimEnd()}…` : kept;
}
export const flagOf = (country: string | null) => (country && /^[A-Z]{2}$/.test(country) ? String.fromCodePoint(...[...country].map((letter) => 127397 + letter.charCodeAt(0))) : "");
export function partsOf(sold: Sold, lang: string, words: string, ring?: string): Parts {
  const mine = said[lang] ?? said.en!;
  let country = sold.country ?? "";
  try { if (country) country = new Intl.DisplayNames([lang], { type: "region" }).of(country) ?? country; } catch { /* The code stays. */ }
  return { sale: mine.sale, amount: sold.amount, items: `${sold.items > 1 ? `${sold.items} ${mine.many}` : mine.one}${ring ? ` (${ring})` : ""}`, product: shortTitle(sold.product), shop: sold.shop, country, flag: flagOf(sold.country), order: sold.order ? `#${sold.order}` : "", words: words.trim() };
}
/** An estimate arrives with its words, then a colon, then the figure ("Profit: €14.20"). The seller may have a green dot before the
 *  figure: a notification cannot colour its text, an emoji keeps its own colour. */
export const dotted = (amount: string, on: boolean) => (on ? amount.replace(": ", ": 🟢 ") : amount);
/** Beside "New sale", an estimate is written as its figure alone ("New sale · €14.20"): the seller chose which one it is. The words
 *  stay when "New sale" is not in the title, and when a product has no cost, so that what Etsy leaves never passes for a profit. */
export const written = (amount: string, title: readonly string[], noCost?: boolean) => (noCost || !title.includes("sale") ? amount : amount.slice(amount.indexOf(": ") < 0 ? 0 : amount.indexOf(": ") + 2));
export type Piece = { field: NoticeField; text: string; /** What stands before it. */ gap: string };
/** The fields that have something to say. A flag stands next to its neighbour, the others are set apart by a point. */
export function piecesOf(fields: readonly string[], parts: Parts): Piece[] {
  // An amount that keeps its words ("From Etsy: €22.94") stands without "New sale", which would push the figure off a closed notification.
  const figure = fields.includes("amount") && parts.amount.includes(": ");
  const kept = (fields as NoticeField[]).filter((field) => NOTICE_FIELDS.includes(field) && parts[field] && !(figure && field === "sale"));
  return kept.map((field, at) => ({ field, text: parts[field], gap: !at ? "" : field === "flag" || kept[at - 1] === "flag" ? " " : " · " }));
}
export const lineOf = (fields: readonly string[], parts: Parts) => piecesOf(fields, parts).map((piece) => piece.gap + piece.text).join("");

/** One article alone was never counted: the first text goes on without it, and a text the seller arranged says it. */
export const fieldsOf = (design: Notice, items: number) => ({ title: design.title, body: items < 2 && design.body.join() === defaults.notice.body.join() ? design.body.filter((field) => field !== "items") : design.body });

/** A picture that was asked for and does not exist is not shown. */
export const shownLogo = (design: Notice) => (design.logo === "image" && !design.logoImage ? "app" : design.logo);
export const shownRight = (design: Notice) => (design.right === "image" && !design.rightImage ? "none" : design.right);
export const shownBig = (design: Notice) => (design.big === "image" && !design.bigImage ? "none" : design.big);
/** Android has one place for a picture once the logo is the seller's (it is then a conversation): the large one goes before the right one. */
export const pictures = (design: Notice): { right: "right" | "big" | null; big: "right" | "big" | null; talk: boolean } => {
  const talk = shownLogo(design) !== "app", right = shownRight(design) !== "none" ? "right" as const : null, big = shownBig(design) !== "none" ? "big" as const : null;
  return talk ? { right: big ?? right, big: big ?? right, talk } : { right, big, talk };
};
/** Whether the seller changed anything. Until then, alerts are sent as they always were. */
export const isPlain = (design: Notice) => lineUp(design) === lineUp(defaults.notice);
const lineUp = (design: Notice) => JSON.stringify([design.title, design.body, design.color, shownLogo(design), shownRight(design), shownBig(design)]);
export const usesPhoto = (design: Notice) => design.logo === "photo" || design.right === "photo" || design.big === "photo";

/** Ready-made designs: a start in one touch. They leave the seller's words and pictures as they are. */
export const STYLES = {
  classic: { title: ["sale", "amount"], body: ["shop", "items"], logo: "app", right: "none", big: "none" },
  country: { title: ["sale", "amount"], body: ["country", "items", "shop"], logo: "app", right: "flag", big: "none" },
  product: { title: ["amount", "country"], body: ["product", "items"], logo: "app", right: "photo", big: "photo" },
  person: { title: ["shop", "amount"], body: ["product", "flag"], logo: "photo", right: "none", big: "photo" },
} as const satisfies Record<string, Partial<Record<keyof Notice, unknown>>>;
export type Style = keyof typeof STYLES;
export const styleOf = (design: Notice) => (Object.keys(STYLES) as Style[]).find((name) => Object.entries(STYLES[name]).every(([key, value]) => JSON.stringify(design[key as keyof Notice]) === JSON.stringify(value))) ?? null;
/** The brand first, then colours that stay readable on a light and on a dark notification. */
export const NOTICE_COLORS = ["#2047FD", "#71B9FF", "#111318", "#15803D", "#B45309", "#B3261E", "#7C3AED", "#DB2777"] as const;
