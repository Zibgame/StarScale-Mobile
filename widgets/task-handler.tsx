import AsyncStorage from "@react-native-async-storage/async-storage";
import type { WidgetTaskHandlerProps } from "react-native-android-widget";
import { api, loadToken } from "../lib/api";
import { TodayWidget, type TodayData } from "./TodayWidget";

async function read(): Promise<TodayData> {
  const empty = { shop: "StarScale", revenue: "", orders: 0, toShip: null };
  if (!(await loadToken())) return { ...empty, note: "Open StarScale to sign in" };
  try {
    const { shops } = await api<{ shops: { id: string; name: string; currency: string; connected: boolean }[] }>("/api/mobile/v1/shops");
    const wanted = await AsyncStorage.getItem("shop");
    const shop = shops.find((item) => item.id === wanted) ?? shops[0];
    if (!shop?.connected) return { ...empty, shop: shop?.name ?? "StarScale", note: "Shop not connected" };
    const today = await api<{ orders?: number; revenue?: Record<string, string>; to_ship?: number | null }>(`/api/mobile/v1/today?shop=${shop.id}`);
    const currency = today.revenue?.[shop.currency] !== undefined ? shop.currency : Object.keys(today.revenue ?? {})[0] ?? shop.currency;
    return { shop: shop.name, revenue: new Intl.NumberFormat(undefined, { style: "currency", currency }).format(Number(today.revenue?.[currency] ?? 0)), orders: today.orders ?? 0, toShip: today.to_ship ?? null };
  } catch {
    return { ...empty, note: "No connection" };
  }
}

export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  if (props.widgetAction === "WIDGET_DELETED" || props.widgetAction === "WIDGET_CLICK") return;
  props.renderWidget(<TodayWidget data={await read()} />);
}
