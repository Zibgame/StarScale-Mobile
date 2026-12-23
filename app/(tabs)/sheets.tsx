import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { Icon } from "@/components/icons";
import { Body, Bones, Button, Choice, Confirm, Empty, Failure, Head, Label, Line, Page, Strip, Title } from "@/components/ui";
import { chime } from "@/lib/alerts";
import { api, ApiError } from "@/lib/api";
import { font, usePrefs } from "@/lib/prefs";
import { useShops } from "@/lib/shops";
import { uuid } from "@/lib/uuid";

type SheetList = { sheets: { sheet_id: string; name: string; tab: string; ready_to_use: boolean }[]; note?: string };
type Status = { counts: { ready: number; review: number; already_shipped: number; no_tracking: number }; orders_listed: { order: string; status: string; reason?: string; tracking?: string; carrier?: string }[]; etsy_orders_not_in_sheet: number | { unknown: string }; warning?: string };
type Preview = { count: number; orders: { order_id: number; item: string; quantity: number; ship_by?: string }[]; note: string };

export default function SheetSync() {
  const { t, colors, gap, buzz, settings } = usePrefs();
  const { shop } = useShops();
  const [sheets, setSheets] = useState<SheetList | null>(null);
  const [sheet, setSheet] = useState<string | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [confirm, setConfirm] = useState<"send" | "import" | null>(null);
  const [result, setResult] = useState("");
  // One key per confirmation: a second tap or a retry after a lost answer is the same operation for the server.
  const key = useRef(uuid());
  const call = useCallback(<T,>(action: string, extra: Record<string, unknown> = {}, sheetId = sheet, withKey?: string) =>
    api<T>("/api/mobile/v1/sheets", { body: { action, shop: shop!.id, sheet: sheetId ?? undefined, args: extra }, key: withKey }), [shop, sheet]);

  useEffect(() => {
    if (!shop) return;
    setSheets(null); setSheet(null); setStatus(null); setPreview(null); setResult(""); setError(null);
    call<SheetList>("list_sheets", {}, null).then(async (list) => {
      // The sheet used last in this shop, or the first one.
      const last = await AsyncStorage.getItem(`sheet:${shop.id}`);
      setSheets(list); setSheet((list.sheets.find((one) => one.sheet_id === last) ?? list.sheets[0])?.sheet_id ?? null);
    }).catch(setError);
  }, [shop?.id]);

  const load = useCallback(async () => {
    if (!sheet) return;
    setError(null);
    try {
      const [state, news] = await Promise.all([call<Status>("get_sheet_status", { limit: 30 }), call<Preview>("preview_sheet_import")]);
      setStatus(state); setPreview(news);
    } catch (failure) {
      setError(failure as ApiError);
    }
  }, [sheet, call]);
  useEffect(() => { void load(); if (sheet && shop) void AsyncStorage.setItem(`sheet:${shop.id}`, sheet); }, [sheet]);

  const ready = status?.counts.ready ?? 0;
  const incoming = preview?.count ?? 0;

  // The answer to the last touch leaves when another sheet is opened.
  useEffect(() => setResult(""), [sheet]);

  async function run(kind: "send" | "import") {
    try {
      const done = kind === "send"
        ? await call<{ sent?: number; failed?: number; note?: string }>("send_sheet_tracking", { expected_count: Math.min(ready, 100), confirmed: true }, sheet, key.current)
        : await call<{ added: number }>("import_sheet_orders", { expected_count: incoming, confirmed: true }, sheet, key.current);
      setResult(kind === "send" ? t("{count} tracking numbers sent to Etsy.", { count: (done as { sent?: number }).sent ?? 0 }) : t("{count} orders added to the sheet.", { count: (done as { added: number }).added }));
      key.current = uuid();
      setConfirm(null); buzz("done"); chime(settings, "done");
      await load();
    } catch (failure) {
      setConfirm(null); buzz("oops");
      setError(failure as ApiError);
    }
  }

  if (!shop) return <Page><Bones /></Page>;
  const send = Math.min(ready, 100), usable = sheets?.sheets.find((item) => item.sheet_id === sheet)?.ready_to_use, look = status?.orders_listed.filter((item) => item.status !== "ready") ?? [];
  const figure = (n: number, label: string, color: string) => (
    <View accessible style={{ width: "50%", paddingVertical: gap(14), paddingHorizontal: 14, borderLeftWidth: 4, borderColor: color }}>
      <Text style={{ color: colors.ink, fontFamily: font.bold, fontSize: 32, lineHeight: 38, letterSpacing: -1.2, fontVariant: ["tabular-nums"] }}>{n}</Text>
      <Label>{label}</Label>
    </View>
  );
  return (
    <Page refresh={load} footer={status && (ready > 0 || incoming > 0) ? <>
      {ready > 0 && <Button label={t("Send {count} tracking numbers", { count: send })} onPress={() => { key.current = uuid(); setConfirm("send"); }} />}
      {incoming > 0 && <Button label={t("Add {count} orders to the sheet", { count: incoming })} kind={ready > 0 ? "quiet" : "primary"} onPress={() => { key.current = uuid(); setConfirm("import"); }} />}
    </> : undefined}>
      <Title>Sheet Sync</Title>
      {sheets && sheets.sheets.length > 1 && <Strip>{sheets.sheets.map((item) => <Choice key={item.sheet_id} label={item.name} on={sheet === item.sheet_id} onPress={() => setSheet(item.sheet_id)} />)}</Strip>}
      {error && <Failure error={error} retry={() => { setError(null); void load(); }} />}
      {sheets && sheets.sheets.length === 0 && <Empty text={t("No sheet is linked to this shop yet. Link one on starscale.app, Sheet Sync.")} />}
      {sheets && sheet && !usable && <Body>{t("Finish this sheet's columns on starscale.app first.")}</Body>}
      {result ? <View accessibilityLiveRegion="polite" style={{ flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderColor: colors.ok, padding: 16 }}><Icon name="check" color={colors.ok} /><Text style={{ flex: 1, color: colors.ok, fontFamily: font.bold, fontSize: 16, lineHeight: 22 }}>{result}</Text></View> : null}
      {!status && !error && (!sheets || (sheet && usable)) && <Bones />}
      {status && <>
        <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 10 }}>
          {figure(status.counts.ready, t("Ready"), colors.ok)}{figure(status.counts.review, t("To check"), colors.warn)}{figure(status.counts.already_shipped, t("Shipped"), colors.blue)}{figure(status.counts.no_tracking, t("No tracking"), colors.muted)}
        </View>
        {status.warning && <Body muted>{status.warning}</Body>}
        {!ready && !incoming && <Body muted>{t("Everything is up to date.")}</Body>}
        {incoming > 0 && <><Head>{t("New orders for the sheet")}</Head><View>{preview?.orders.slice(0, 6).map((order, index) => <Line key={order.order_id} first={!index} title={order.item} text={`#${order.order_id}`} value={`${order.quantity}×`} />)}</View>{incoming > 6 && <Body muted>{t("and {count} more", { count: incoming - 6 })}</Body>}</>}
        {look.length > 0 && <><Head>{t("To look at")}</Head><View>{look.slice(0, 12).map((item, index) => <Line key={item.order} first={!index} title={`#${item.order}`} text={item.reason} value={item.status === "review" ? t("To check") : item.status === "no_tracking" ? t("No tracking") : item.status} tone={item.status === "review" ? colors.warn : undefined} />)}</View><Body muted>{t("Orders marked 'to check' (two numbers, possible China, not approved) are never sent from here.")}</Body></>}
      </>}

      <Confirm
        visible={confirm === "send"}
        title={t("Send {count} tracking numbers to Etsy?", { count: Math.min(ready, 100) })}
        text={t("The buyers are told and the orders are marked shipped. This cannot be undone. Only numbers marked ready are sent, on {shop}.", { shop: shop.name })}
        action={t("Send to Etsy")}
        onCancel={() => setConfirm(null)}
        onConfirm={() => run("send")}
      />
      <Confirm
        visible={confirm === "import"}
        title={t("Add {count} orders to the sheet?", { count: incoming })}
        text={t("They are written at the end of the linked sheet of {shop}, under a grey line.", { shop: shop.name })}
        action={t("Add to the sheet")}
        onCancel={() => setConfirm(null)}
        onConfirm={() => run("import")}
      />
    </Page>
  );
}
