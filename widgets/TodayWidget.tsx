import { FlexWidget, TextWidget } from "react-native-android-widget";

export type TodayData = { shop: string; revenue: string; orders: number; toShip: number | null; note?: string };

/** Home-screen widget: today's sales of the active shop, the same brand blue as the app. Tapping it opens the app. */
export function TodayWidget({ data }: { data: TodayData }) {
  return (
    <FlexWidget clickAction="OPEN_APP" style={{ height: "match_parent", width: "match_parent", padding: 14, justifyContent: "space-between", backgroundGradient: { from: "#0B1B66", to: "#2047FD", orientation: "TL_BR" } }}>
      <TextWidget text={data.shop} style={{ fontSize: 12, color: "#C9D6FF" }} maxLines={1} truncate="END" />
      <TextWidget text={data.note ?? data.revenue} style={{ fontSize: data.note ? 14 : 32, fontWeight: "700", color: "#FFFFFF" }} maxLines={1} />
      <TextWidget text={data.note ? "" : `${data.orders} orders · ${data.toShip ?? "–"} to ship`} style={{ fontSize: 12, color: "#E5ECFF" }} maxLines={1} />
    </FlexWidget>
  );
}
