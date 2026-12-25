import { Image, type ImageStyle, type StyleProp } from "react-native";
import type { Sheet } from "@/components/listing";
import type { RunText, SetText } from "@/components/photo-text";
import { authHeader } from "@/lib/api";
import { API } from "@/lib/config";

export type RunState = "running" | "failed" | "done" | "cancelled";
export type ListingRun = { id: string; title: string; state: RunState; published: boolean; /** It was on sale and no longer is. */ off?: boolean; /** Deleted on Etsy since. */ gone?: boolean; created: string; cover: string | null };
/** The whole library of a shop. `drafted`: something of it is on Etsy. */
export type LibraryItem = Omit<ListingRun, "cover"> & { off: boolean; gone: boolean; drafted: boolean; photos: string[] };
/** What "Create a listing" starts from, for one shop. `balance` is null when this account does not pay. */
export type CreateHome = {
  templates: { id: string; name: string; category: string | null; cover: string | null; photoSet: string | null; /** Who writes the letters, when the template says so. */ textBy?: "after" | "ai" | null; keepsTexts: boolean }[];
  sets: { id: string; name: string; photos: number; cover: string | null; credits: number; /** Absent until the site says it. */ text?: SetText }[];
  texts: { standard: number; best: number }; balance: number | null; designs: string[]; runs: ListingRun[];
};
export type ListingView = {
  id: string; state: RunState; stage: "photos" | "texts" | "draft" | "options" | "details" | "pictures" | "links" | "check"; error: string | null; photos: { state: "waiting" | "done" | "failed"; asset: string | null }[];
  sent: number; pictures: number; title: string; published: { at: string; url: string | null } | null; schedule: { at: string; zone: string } | null; unsent: string | null; created: string; /** Deleted on Etsy since. */ gone?: boolean; /** It was on sale and no longer is. */ off?: boolean; drafted: boolean; text?: RunText | null; sheet: Sheet | null; fee_usd: number;
};
export const listingsPath = (shop: string) => `/api/mobile/v1/listings?shop=${shop}`;

/** A picture of this shop, fetched with the phone's own token: it is never public. */
export function ShopShot({ shop, asset, kept, large, style, fit = "cover" }: { shop: string; asset?: string | null; kept?: string | null; large?: boolean; style?: StyleProp<ImageStyle>; fit?: "cover" | "contain" }) {
  const uri = asset || kept ? `${API}${listingsPath(shop)}&${asset ? `asset=${asset}${large ? "&large=1" : ""}` : `kept=${kept}`}` : null;
  return <Image accessibilityIgnoresInvertColors source={uri ? { uri, headers: authHeader() } : undefined} resizeMode={fit} style={[{ backgroundColor: "#050A22" }, style]} />;
}

type T = (text: string, params?: Record<string, string | number>) => string;
const doing = { texts: "Writing the texts", draft: "Creating the draft", options: "Filling the options", details: "Filling the details", links: "Filling the details", check: "Checking the draft" } as const;
/** Where a listing being made stands, in words. */
export function stageWords({ stage, photos, sent, pictures }: ListingView, t: T) {
  if (stage === "photos") return photos.length ? t("Photo {now} of {total}", { now: Math.min(photos.filter((photo) => photo.state === "done").length + 1, photos.length), total: photos.length }) : t("Waiting for its turn");
  return stage === "pictures" ? t("Sending photo {now} of {total}", { now: Math.min(sent + 1, pictures), total: pictures }) : t(doing[stage]);
}
export const stateWords = (run: Pick<ListingRun, "state" | "published" | "off" | "gone">, t: T) => run.gone ? t("No longer on Etsy") : run.off ? t("Off sale") : run.published ? t("Published") : run.state === "running" ? t("In progress") : run.state === "failed" ? t("Stopped") : t("Draft to publish");
