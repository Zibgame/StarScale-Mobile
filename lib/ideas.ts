// Product ideas: the figures come from StarScale (docs/PRODUCT-IDEAS.md in the site's repository). The search belongs to no shop.
import AsyncStorage from "@react-native-async-storage/async-storage";

export type Product = {
  id: number; title: string; tags: string[]; shop: string | null; created: number | null; price: { value: number; currency: string } | null; eur: number | null; views: number | null; favorites: number | null;
  perDay: number | null; shopSales: number | null; country: string | null; photo: string | null; demand: number | null; score: number; reviews: number | null; sales: number | null; revenue: number | null;
};
export type Details = { photos: string[]; description: string; materials: string[]; latest: { rating: number; text: string }[]; shopRating: number | null; shopReviews: number | null };
/** `choose`: the flow works from photos of the product that a person picks. */
export type IdeaFlow = { id: string; name: string; credits: number; choose?: boolean };
/** `loose`: saved on the site without a shop. */
export type IdeaHome = { saved: number[]; loose?: number[]; allowance: { used: number; limit: number | null }; flows: IdeaFlow[]; launch?: IdeaFlow[] };
export const ideasPath = (shop: string) => `/api/mobile/v1/ideas?shop=${shop}`;

/** The products on screen, so that the page of one opens at once. */
const seen = new Map<number, Product>();
export const remember = (items: Product[]) => { for (const item of items) seen.set(item.id, item); };
export const known = (id: number) => seen.get(id) ?? null;
/** What the site sends when a flow starts from a product. */
export const startOf = (item: Product) => ({ id: item.id, title: item.title, tags: item.tags, photo: item.photo, score: item.score, price: item.price?.value ?? null });

export const sorts = ["score", "sales", "new", "price"] as const;
export type Sort = (typeof sorts)[number];
/** At least 10 buyer reviews in 90 days: the site's own proof that a listing sells. */
export const proven = (item: Product) => (item.reviews ?? 0) >= 10;
const figure = (item: Product, sort: Sort) => (sort === "new" ? item.created : sort === "price" ? (item.eur === null ? null : -item.eur) : item[sort]);
/** Best first; an unknown figure goes last. */
export const sorted = (items: Product[], sort: Sort) => [...items].sort((a, b) => {
  const left = figure(a, sort), right = figure(b, sort);
  if (left === null || right === null) return left === right ? b.score - a.score : left === null ? 1 : -1;
  return right - left || b.score - a.score;
});

/** The last search and the last words stay on this phone only: StarScale never keeps what is searched. */
const LAST = "ideas-last", WORDS = "ideas-words";
export type Found = { q: string; items: Product[] };
const read = async <T,>(key: string): Promise<T | null> => { try { return JSON.parse((await AsyncStorage.getItem(key)) ?? "null") as T | null; } catch { return null; } };
export const lastFound = () => read<Found>(LAST);
export const lastWords = async () => (await read<string[]>(WORDS)) ?? [];
export async function keepFound(found: Found) {
  const words = [found.q, ...(await lastWords()).filter((item) => item.toLowerCase() !== found.q.toLowerCase())].slice(0, 8);
  // One after the other: a full storage loses the products, never the words.
  await AsyncStorage.setItem(WORDS, JSON.stringify(words)).catch(() => undefined);
  await AsyncStorage.setItem(LAST, JSON.stringify(found)).catch(() => undefined);
  return words;
}
