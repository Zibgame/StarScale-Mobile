// Every page of the app that can be a tab, and where it leads.
import type { IconName } from "@/components/icons";
import type { TABS } from "./settings-rules";

export type Place = (typeof TABS)[number];
/** `name` is a key of the translations; `file` the screen in app/(tabs). */
export const places: Record<Place, { name: string; file: string; icon: IconName }> = {
  today: { name: "Today", file: "index", icon: "today" },
  orders: { name: "Orders", file: "orders", icon: "orders" },
  create: { name: "Create", file: "create", icon: "create" },
  flows: { name: "StarFlow", file: "flows", icon: "flows" },
  insights: { name: "Insights", file: "insights", icon: "insights" },
  ideas: { name: "Product ideas", file: "ideas", icon: "ideas" },
  sheets: { name: "Sheet Sync", file: "sheets", icon: "sheets" },
  library: { name: "Your listings", file: "library", icon: "library" },
  photos: { name: "Listing photos", file: "photos", icon: "photos" },
  cleaner: { name: "CleanDrop", file: "cleaner", icon: "cleaner" },
  billing: { name: "Credits and plan", file: "billing", icon: "billing" },
};
export const pathOf = (place: Place) => (place === "today" ? "/" : `/${places[place].file}`) as "/";
