import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { Body, Button, Card, Choice, Confirm, Failure, Label, Page, Row, Title } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { font, usePrefs } from "@/lib/prefs";
import { useShops } from "@/lib/shops";
import { uuid } from "@/lib/uuid";

type SheetList = { sheets: { sheet_id: string; name: string; tab: string; ready_to_use: boolean }[]; note?: string };
type Status = { counts: { ready: number; review: number; already_shipped: number; no_tracking: number }; orders_listed: { order: string; status: string; reason?: string; tracking?: string; carrier?: string }[]; etsy_orders_not_in_sheet: number | { unknown: string }; warning?: string };
type Preview = { count: number; orders: { order_id: number; item: string; quantity: number; ship_by?: string }[]; note: string };

export default function SheetSync() {
  const { t, colors } = usePrefs();
  const { shop } = useShops();
  const router = useRouter();
  const [sheets, setSheets] = useState<SheetList | null>(null);
  const [sheet, setSheet] = useState<string | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<"send" | "import" | null>(null);
  const [result, setResult] = useState("");
  // One key per confirmation: a second tap or a retry after a lost answer is the same operation for the server.
  const key = useRef(uuid());
  const call = useCallback(<T,>(action: string, extra: Record<string, unknown> = {}, sheetId = sheet, withKey?: string) =>
    api<T>("/api/mobile/v1/sheets", { body: { action, shop: shop!.id, sheet: sheetId ?? undefined, args: extra }, key: withKey }), [shop, sheet]);

  useEffect(() => {
    if (!shop) return;
    setSheets(null); setSheet(null); setStatus(null); setPreview(null); setResult(""); setError(null);
    call<SheetList>("list_sheets", {}, null).then((list) => { setSheets(list); if (list.sheets.length === 1) setSheet(list.sheets[0]!.sheet_id); }).catch(setError);
  }, [shop?.id]);

  const load = useCallback(async () => {
    if (!sheet) return;
    setBusy(true); setError(null); setResult("");
    try {
      const [state, news] = await Promise.all([call<Status>("get_sheet_status", { limit: 30 }), call<Preview>("preview_sheet_import")]);
      setStatus(state); setPreview(news);
    } catch (failure) {
      setError(failure as ApiError);
    } finally {
      setBusy(false);
    }
  }, [sheet, call]);
  useEffect(() => { void load(); }, [sheet]);

  const ready = status?.counts.ready ?? 0;
  const incoming = preview?.count ?? 0;

  async function run(kind: "send" | "import") {
    try {
      const done = kind === "send"
        ? await call<{ sent?: number; failed?: number; note?: string }>("send_sheet_tracking", { expected_count: Math.min(ready, 100), confirmed: true }, sheet, key.current)
        : await call<{ added: number }>("import_sheet_orders", { expected_count: incoming, confirmed: true }, sheet, key.current);
      setResult(kind === "send" ? t("{count} tracking numbers sent to Etsy.", { count: (done as { sent?: number }).sent ?? 0 }) : t("{count} orders added to the sheet.", { count: (done as { added: number }).added }));
      key.current = uuid();
      setConfirm(null);
      await load();
    } catch (failure) {
      setConfirm(null);
      setError(failure as ApiError);
    }
  }

  if (!shop) return null;
  const pill = (n: number, label: string, color: string) => (
    <View style={{ flex: 1, minWidth: "45%", borderLeftWidth: 4, borderColor: color, paddingLeft: 10 }}>
      <Text style={{ color: colors.ink, fontFamily: font.bold, fontSize: 30, letterSpacing: -1 }}>{n}</Text>
      <Label>{label}</Label>
    </View>
  );

  return (
    <Page standalone>
      <Title accent={t("Sync")}>{t("Sheet")}</Title>
      <Body muted>{shop.name}</Body>
      {error && <Failure error={error} retry={() => { setError(null); void load(); }} />}
      {sheets && sheets.sheets.length === 0 && <Card><Body>{t("No sheet is linked to this shop yet. Link one on starscale.app, Sheet Sync.")}</Body></Card>}
      {sheets && sheets.sheets.length > 1 && <Row>{sheets.sheets.map((item) => <Choice key={item.sheet_id} label={`${item.name}`} on={sheet === item.sheet_id} onPress={() => setSheet(item.sheet_id)} />)}</Row>}
      {sheets && sheet && !sheets.sheets.find((item) => item.sheet_id === sheet)?.ready_to_use && <Card><Body>{t("Finish this sheet's columns on starscale.app first.")}</Body></Card>}
      {result ? <Card style={{ borderColor: colors.ok }}><Text style={{ color: colors.ok, fontFamily: font.bold, fontSize: 16 }}>{result}</Text></Card> : null}
      {busy && !status && <Body muted>{t("Loading…")}</Body>}

      {status && (
        <>
          <Card>
            <Label>{t("AutoShip")}</Label>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 18 }}>
              {pill(status.counts.ready, t("Ready"), colors.ok)}
              {pill(status.counts.review, t("To check"), colors.warn)}
              {pill(status.counts.already_shipped, t("Shipped"), colors.blue)}
              {pill(status.counts.no_tracking, t("No tracking"), colors.muted)}
            </View>
            {status.warning && <Body muted>{status.warning}</Body>}
            <Body muted>{t("Orders marked 'to check' (two numbers, possible China, not approved) are never sent from here.")}</Body>
            <Button label={ready ? t("Send {count} tracking numbers", { count: Math.min(ready, 100) }) : t("Nothing ready to send")} disabled={!ready} onPress={() => { key.current = uuid(); setConfirm("send"); }} />
          </Card>

          <Card>
            <Label>{t("New orders for the sheet")}</Label>
            <Text style={{ color: colors.ink, fontFamily: font.bold, fontSize: 26, letterSpacing: -0.8 }}>{incoming}</Text>
            {preview?.orders.slice(0, 6).map((order) => (
              <Text key={order.order_id} numberOfLines={1} style={{ color: colors.muted, fontFamily: font.regular, fontSize: 13 }}>#{order.order_id} · {order.quantity}× {order.item}</Text>
            ))}
            {incoming > 6 && <Body muted>{t("and {count} more", { count: incoming - 6 })}</Body>}
            <Button label={incoming ? t("Add {count} orders to the sheet", { count: incoming }) : t("Sheet is up to date")} kind="quiet" disabled={!incoming} onPress={() => { key.current = uuid(); setConfirm("import"); }} />
          </Card>

          {status.orders_listed.length > 0 && (
            <Card>
              <Label>{t("To look at")}</Label>
              {status.orders_listed.filter((item) => item.status !== "ready").slice(0, 12).map((item) => (
                <View key={item.order} style={{ borderTopWidth: 1, borderColor: colors.rule, paddingTop: 8 }}>
                  <Text style={{ color: colors.ink, fontFamily: font.bold }}>#{item.order} · {item.status === "review" ? t("To check") : item.status === "no_tracking" ? t("No tracking") : item.status}</Text>
                  {item.reason ? <Body muted>{item.reason}</Body> : null}
                </View>
              ))}
            </Card>
          )}
        </>
      )}
      <Button label={t("Back")} kind="quiet" onPress={() => router.back()} />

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
