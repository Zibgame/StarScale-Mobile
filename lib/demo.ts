// Made-up answers for the local test build ("StarScale Test"): no account, no shop, no network. EXPO_PUBLIC_DEMO is never set for the real app,
// and this file is then left out of it.
import { clean, defaults, TABS, write, type AppSettings } from "./settings-rules";

const day = 86_400_000, wave = (seed: number) => { const x = Math.sin(seed * 12.9898) * 43758.5453; return x - Math.floor(x); };
let settings: AppSettings | null = null, sales = 11, fresh: string | null = "11111111-1111-4111-8111-111111111111";
const shops = [{ id: "a0000000-0000-4000-8000-000000000001", name: "Atelier Démo", currency: "EUR", connected: true, color: null }, { id: "a0000000-0000-4000-8000-000000000002", name: "Studio Test", currency: "USD", connected: true, color: null }];
const names = ["Personalized ceramic mug, 11 oz", "Tote bag, hand printed", "Linen apron with pockets", "Botanical wall print A3", "Soy candle, cedar"];
const orders = Array.from({ length: 14 }, (_, index) => ({ order_id: 3500012345 - index * 731, created_at: new Date(Date.now() - index * 5_400_000).toISOString(), status: index > 9 ? "Completed" : "Paid", paid: true, shipped: index > 9, total: (18 + wave(index) * 60).toFixed(2), currency: "EUR", items: [{ title: names[index % 5]!, quantity: 1 + (index % 3) }], ship_by_days: index > 9 ? null : index - 1.4, shipments: index > 9 ? [{ carrier: "La Poste", tracking_code: `LA00${index}234567FR` }] : [] }));
function insights(range: string) {
  const n = { "7d": 7, "30d": 30, "90d": 90, "120d": 120, all: 420 }[range] ?? 30;
  const one = (at: number, up: number) => { const count = Math.round((5 + 7 * wave(at) + 4 * Math.sin(at / 4.5) + at / 60) * up), revenue = Math.round(count * (26 + 9 * wave(at + 99)) * 100) / 100; return { orders: Math.max(0, count), revenue: Math.max(0, revenue), net: Math.round(revenue * (0.24 + 0.16 * wave(at + 7)) * 100) / 100 }; };
  const series = Array.from({ length: n }, (_, index) => ({ at: new Date(Date.now() - (n - 1 - index) * day).toISOString().slice(0, 10), ...one(500 + index - n, 1) })), before = Array.from({ length: n }, (_, index) => one(200 + index, 0.86));
  const sum = (list: { orders: number; revenue: number; net: number }[], key: "orders" | "revenue" | "net") => list.reduce((all, item) => all + item[key], 0), orders = sum(series, "orders"), revenue = sum(series, "revenue"), net = sum(series, "net");
  return { shop: shops[0]!.id, connected: true, range, currency: "EUR", updating: false, toShip: { count: 9, late: 1 }, totals: { orders, items: Math.round(orders * 1.2), revenue, net, fees: -revenue * 0.11, ads: -revenue * 0.07, taxes: -revenue * 0.09, refunds: -revenue * 0.01, cogs: revenue * 0.31, other: 0, average: revenue / orders },
    changes: { orders: orders / sum(before, "orders") - 1, revenue: revenue / sum(before, "revenue") - 1, net: -0.032 }, series, before: range === "all" ? null : before,
    products: names.map((title, index) => ({ listing: index + 1, title, units: 64 - index * 11, revenue: 1800 - index * 290 })), places: [["US", 120, "États-Unis"], ["FR", 61, "France"], ["GB", 38, "Royaume-Uni"], ["DE", 22, "Allemagne"], ["CA", 9, "Canada"]].map(([country, orders, name]) => ({ country, name, orders, revenue: Number(orders) * 29 })), missing: 0,
    month: { day: 23, days: 31, revenue: 6240, forecast: { revenue: { mid: 8420, low: 7900, high: 8950 }, profit: { mid: 2510, low: 2200, high: 2800 } }, net: { done: 1710, mid: 2390 } }, expenses: [{ id: "b0000000-0000-4000-8000-000000000001", name: "Packaging", category: "supplies", amount: 48, every: "month", starts: "2026-03-01", ends: null }] };
}
const run = (id: string, name: string, state: string, hours: number, drafts = 0) => ({ id, name, state, created: new Date(Date.now() - hours * 3_600_000).toISOString(), image: null, drafts });
const flow = { id: "f0000000-0000-4000-8000-000000000001", name: "Une idée, une annonce", favourite: true, start: "watch", credits: 14, issue: null, watch: { every: 1, hour: 8, zone: "Europe/Paris", cap: 60 }, next: new Date(Date.now() + 9 * 3_600_000).toISOString(), note: null, last: { id: "r1", state: "done", at: new Date(Date.now() - 8_000_000).toISOString() }, publishes: false, revision: 3, blocks: ["watch", "score", "design", "ask", "make"] };
const flows = [flow, { ...flow, id: "f0000000-0000-4000-8000-000000000002", name: "Refaire mes photos", favourite: false, start: "listing", watch: null, next: null, credits: 24 }, { ...flow, id: "f0000000-0000-4000-8000-000000000003", name: "Depuis une image", favourite: false, start: "image", watch: null, next: null, credits: 6, last: null }];
const step = (id: string, type: string, name: string, credits = 0, fields: unknown[] = [], depth = 0, way: string | null = null) => ({ id, depth, way, type, name, credits, fields });
const listing = (index: number, more: object) => ({ id: `c0000000-0000-4000-8000-00000000000${index}`, title: names[index % 5]!, state: "done", published: false, off: false, gone: false, drafted: true, created: new Date(Date.now() - index * day).toISOString(), photos: [], cover: null, ...more });
const listings = [listing(1, {}), listing(2, { published: true }), listing(3, { published: true, off: true }), listing(4, { published: true })];
const sheet = { title: names[0], description: "A mug for the morning.\n\nDishwasher safe.", tags: ["mug", "gift", "ceramic"], photos: [], price: { from: 24.9, to: 29.9, currency: "EUR" }, options: [{ name: "Color", values: ["White", "Black"] }], asks: [], category: "Mugs", section: null, shipping: "Standard", days: { min: 1, max: 3 }, returns: { yes: true, days: 14 }, materials: ["Ceramic"] };
const library = { items: [["prompt", "SEO generator"], ["keywords", "Mug keywords"], ["note", "Brand voice"], ["link", "Inspiration"]].map(([kind, name], index) => ({ id: `d0000000-0000-4000-8000-00000000000${index}`, kind, name, size: 1240, keywords: kind === "keywords" ? 86 : 0, favorite: index === 0, updated: new Date().toISOString(), description: "", ...(kind === "link" ? { link: "https://www.etsy.com/listing/1" } : {}) })), used: 1, room: 9 };

export async function demo(path: string, { method, body }: { method?: string; body?: unknown }): Promise<unknown> {
  await new Promise((done) => setTimeout(done, 280));
  const url = new URL(path, "https://demo.invalid"), query = url.searchParams, at = url.pathname.replace("/api/mobile/v1/", ""), sent = (body ?? {}) as Record<string, unknown>;
  switch (at) {
    case "shops": return { shops, templates: true };
    case "settings": {
      if (method === "PUT") { settings = write(settings ?? defaults, sent.changes as Record<string, unknown>); return { settings, revision: 1 }; }
      if (body) { fresh = null; return { settings, revision: 2 }; }
      return { settings: settings && clean(settings), revision: 1, open: [...TABS], fresh, changes: [{ id: "11111111-1111-4111-8111-111111111111", at: new Date(Date.now() - 60_000).toISOString(), before: { theme: "light", motion: "calm" }, after: { theme: settings?.theme ?? "system", motion: settings?.motion ?? "full" }, undone: fresh === null }] };
    }
    case "today": {
      // One more sale at each reading, so that the arrival of an order can be looked at.
      sales += 1;
      const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
      const list = Array.from({ length: sales }, (_, index) => ({ at: new Date(midnight.getTime() + (Date.now() - midnight.getTime()) * Math.min(1, wave(index + 3) * 0.7 + (index / sales) * 0.3)).toISOString(), total: (19 + wave(index) * 44).toFixed(2), currency: "EUR", items: 1 }));
      return { shop: shops[0]!.id, connected: true, orders: sales, items: sales + 3, revenue: { EUR: list.reduce((sum, sale) => sum + Number(sale.total), 0).toFixed(2) }, to_ship: 9, sales: list, profit: { net: list.reduce((sum, sale) => sum + Number(sale.total) * 0.38, -6.4), steps: [{ at: midnight.toISOString(), net: -6.4 }, ...list.map((sale) => ({ at: sale.at, net: Number(sale.total) * 0.38 }))], missing: 0, paid: sales } };
    }
    case "tracking": return { tracking_ready: 4 };
    case "insights": return insights(query.get("range") ?? "30d");
    case "orders": return query.has("order") ? { order: orders.find((one) => String(one.order_id) === query.get("order")) } : { orders: query.has("all") ? orders : orders.filter((one) => !one.shipped) };
    case "billing": return { balance: 742, plan: { name: "Pro", credits: 1200, every: "month", until: new Date(Date.now() + 12 * day).toISOString(), cancelled: false, gift: false }, history: Array.from({ length: 12 }, (_, index) => ({ at: new Date(Date.now() - index * day * 0.7).toISOString(), kind: index % 5 === 4 ? "plan" : "spend", delta: index % 5 === 4 ? 1200 : -(4 + index * 2) })) };
    case "library": return query.has("item") ? { ...library.items[0], content: "You write titles for an Etsy shop." } : library;
    case "listings": return query.has("run") ? { id: query.get("run"), state: "done", stage: "check", error: null, photos: [], sent: 0, pictures: 0, title: names[0], published: null, schedule: null, unsent: null, created: new Date().toISOString(), drafted: true, text: { kind: "layer", mixed: false, on: true, can: true, photos: 6, change: null, error: null }, sheet, fee_usd: 0.2 } : query.has("made") ? { listings } : { templates: [{ id: "t1", name: "Mug", category: "Mugs", cover: null, photoSet: "s1", keepsTexts: false }, { id: "t2", name: "Tote bag", category: "Bags", cover: null, photoSet: "s2", keepsTexts: false }], sets: [{ id: "s1", name: "Kitchen", photos: 6, cover: null, credits: 36, text: { photos: 4, by: "after", initials: true } }, { id: "s2", name: "Street", photos: 4, cover: null, credits: 24 }], texts: { standard: 2, best: 6 }, balance: 742, designs: ["x1", "x2", "x3"], runs: listings };
    case "flows": {
      if (body) return sent.action === "launch" ? { runs: ["r1"] } : { done: true };
      if (query.has("flows")) return { flows, credits: 742, watches: true };
      if (query.has("flow")) return { ...flow, balance: 742, watches: true, steps: [step("1", "watch", "Search every day", 0, [{ key: "q", value: "ceramic mug", most: 100 }, { key: "many", value: 2, most: 5, from: 1 }]), step("2", "score", "Only the good ones", 0, [{ key: "score", value: 70, most: 100, from: 0 }]), step("3", "design", "Create an image", 6, [{ key: "prompt", value: "A calm botanical drawing", most: 2000 }], 1, "yes"), step("4", "ask", "Confirm on my phone", 0, [{ key: "note", value: "Keep this one?", most: 200 }], 1), step("5", "make", "Listing from a template", 8, [], 1)] };
      if (query.has("images")) return { images: ["x1", "x2", "x3"] };
      if (query.has("listings")) return { listings: names.map((title, index) => ({ id: String(index + 1), title, price: 20 + index, currency: "EUR" })) };
      if (query.has("run")) return { ...run("r1", "Une idée, une annonce", "asking", 1), error: null, block: null, spent: 6, product: null, source: null, results: [], images: [], can_publish: true, fee_usd: 0.2, ask: { place: "4", note: "Keep this one?", images: [], image: null, photos: [], items: null, texts: { title: names[0], description: "A mug.", tags: ["mug"] }, draft: null, show: { source: true, image: true, listing: true }, sells: 0, yes: "", no: "", redo: [{ from: "3", credits: 6, kind: "image", type: "design" }] } };
      return { runs: [run("r1", "Une idée, une annonce", "asking", 1), run("r2", "Refaire mes photos", "running", 2), run("r3", "Depuis une image", "done", 20, 2), run("r4", "Une idée, une annonce", "failed", 30)], others: [] };
    }
    case "ai": return { balance: 742, cost_per_image: 6, model: "", sets: [{ id: "s1", name: "Kitchen", images: 6 }, { id: "s2", name: "Street", images: 4 }], jobs: [] };
    case "ideas": return query.has("product") ? { item: null, details: { description: "", photos: [], latest: [] } } : { saved: [], flows: [], loose: [], allowance: { limit: 10, used: 3 } };
    case "devices": return { devices: [{ id: "1", name: "Galaxy A15", model: "SM-A156B", created_at: new Date().toISOString(), last_seen_at: new Date().toISOString(), push: true, current: true }] };
    case "notice": return method === "PUT" ? { sent: 1 } : { parts: { sale: "Nouvelle vente", amount: "32,90 €", items: "3 articles", product: "Linen apron with pockets", shop: "Atelier Démo", country: "France", flag: "🇫🇷", order: "#3489201144", words: "" }, amounts: { paid: { amount: "32,90 €", noCost: false }, received: { amount: "Reçu d’Etsy ≈ 27,40 €", noCost: false }, profit: { amount: "Bénéfice ≈ 14,20 €", noCost: false } }, real: true, items: 3, country: "FR", shop: shops[0]!.id, photo: null, images: [], usual: null, phones: 1, ready: 0 };
    case "tones": return { tones: ["kaching", "aurora", "pulse", "glass", "drop", "beam"].map((key) => ({ id: key, name: key[0]!.toUpperCase() + key.slice(1), key, ext: null, version: 1 })) };
    case "sheets": return sent.action === "list_sheets" ? { sheets: [{ sheet_id: "g1", name: "Commandes", tab: "Feuille 1", ready_to_use: true }] } : sent.action === "get_sheet_status" ? { counts: { ready: 4, review: 1, already_shipped: 212, no_tracking: 6 }, orders_listed: [{ order: "3500011614", status: "review", reason: "Two tracking numbers" }], etsy_orders_not_in_sheet: 3 } : { count: 3, orders: orders.slice(0, 3).map((one) => ({ order_id: one.order_id, item: one.items[0]!.title, quantity: 1 })), note: "" };
    default: return {};
  }
}
