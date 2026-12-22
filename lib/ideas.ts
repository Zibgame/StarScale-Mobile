// Product ideas: the figures come from StarScale (docs/PRODUCT-IDEAS.md in the site's repository). The search belongs to no shop.
export type Product = {
  id: number; title: string; tags: string[]; shop: string | null; created: number | null; price: { value: number; currency: string } | null; eur: number | null; views: number | null; favorites: number | null;
  perDay: number | null; shopSales: number | null; country: string | null; photo: string | null; demand: number | null; score: number; reviews: number | null; sales: number | null; revenue: number | null;
};
export type Details = { photos: string[]; description: string; materials: string[]; latest: { rating: number; text: string }[]; shopRating: number | null; shopReviews: number | null };
export type IdeaHome = { saved: number[]; allowance: { used: number; limit: number | null }; flows: { id: string; name: string; credits: number }[] };
export const ideasPath = (shop: string) => `/api/mobile/v1/ideas?shop=${shop}`;

/** The products on screen, so that the page of one opens at once. */
const seen = new Map<number, Product>();
export const remember = (items: Product[]) => { for (const item of items) seen.set(item.id, item); };
export const known = (id: number) => seen.get(id) ?? null;
/** What the site sends when a flow starts from a product. */
export const startOf = (item: Product) => ({ id: item.id, title: item.title, tags: item.tags, photo: item.photo, score: item.score, price: item.price?.value ?? null });
