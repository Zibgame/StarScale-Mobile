import { memo, useState } from "react";
import { Image, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { marketShot } from "@/components/listing";
import { Body, Button, Failure } from "@/components/ui";
import { authHeader, type ApiError } from "@/lib/api";
import { proven, type IdeaFlow, type Product } from "@/lib/ideas";
import { font, usePrefs } from "@/lib/prefs";

export function Heart({ on, color, size = 24 }: { on: boolean; color: string; size?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24"><Path d="M12 20.5 4.2 12.7a5 5 0 0 1 7.1-7.1l.7.8.7-.8a5 5 0 0 1 7.1 7.1z" fill={on ? color : "none"} stroke={color} strokeWidth={1.9} strokeLinejoin="round" /></Svg>;
}

/** One product of the grid: the photo first, then what it sells for and how much it sells. The heart saves without opening it. */
export const Tile = memo(function Tile({ item, saved, onOpen, onSave }: { item: Product; saved: boolean; onOpen: (item: Product) => void; onSave: (item: Product) => void }) {
  const { t, colors, locale } = usePrefs();
  return (
    <View style={{ flex: 1 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={item.title} onPress={() => onOpen(item)} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1, gap: 8 })}>
        {item.photo ? <Image source={{ uri: marketShot(item.photo), headers: authHeader() }} style={{ width: "100%", aspectRatio: 0.9, backgroundColor: "#050A22" }} /> : <View style={{ width: "100%", aspectRatio: 0.9, backgroundColor: "#050A22" }} />}
        <View style={{ gap: 2 }}>
          <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
            <Text numberOfLines={1} style={{ flexShrink: 1, color: colors.ink, fontFamily: font.bold, fontSize: 17 }}>{item.price ? new Intl.NumberFormat(locale, { style: "currency", currency: item.price.currency }).format(item.price.value) : "—"}</Text>
            <Text accessibilityLabel={`${t("Score")} ${item.score}`} style={{ color: colors.blue, fontFamily: font.bold, fontSize: 15 }}>{item.score}<Text style={{ color: colors.muted, fontFamily: font.regular, fontSize: 12 }}>/100</Text></Text>
          </View>
          <Text numberOfLines={1} style={{ color: item.sales && proven(item) ? colors.ok : colors.muted, fontFamily: font.medium, fontSize: 13 }}>{item.sales ? t("~{count} sales a month", { count: item.sales }) : t("Sales unknown")}</Text>
          <Text numberOfLines={1} style={{ color: colors.muted, fontFamily: font.regular, fontSize: 13 }}>{item.title}</Text>
        </View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={saved ? t("Remove from saved") : t("Save this product")} accessibilityState={{ selected: saved }} onPress={() => onSave(item)} style={{ position: "absolute", top: 0, right: 0, width: 48, height: 48, alignItems: "center", justifyContent: "center", backgroundColor: saved ? colors.blue : "rgba(5,10,34,.62)" }}>
        <Heart on={saved} color={saved ? colors.onBlue : "#FFFFFF"} />
      </Pressable>
    </View>
  );
});

/** What to do with a product: one of the shop's flows, or a listing. Two steps in one sheet: choose, then the price and one button. */
export function UseSheet({ visible, shop, flows, photos, canCreate, onLaunch, onCreate, onClose }: {
  visible: boolean; shop: string; flows: IdeaFlow[] | null; /** The photos of the product, to choose from. */ photos: string[]; canCreate: boolean;
  onLaunch: (flow: IdeaFlow, photos: string[]) => Promise<void>; onCreate: () => void; onClose: () => void;
}) {
  const { t, colors } = usePrefs();
  const insets = useSafeAreaInsets();
  const [flow, setFlow] = useState<IdeaFlow | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [problem, setProblem] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  const close = () => { if (busy) return; setFlow(null); setPicked([]); setProblem(null); onClose(); };
  async function launch() {
    if (!flow) return;
    setBusy(true); setProblem(null);
    try { await onLaunch(flow, flow.choose ? picked : []); setFlow(null); setPicked([]); } catch (failure) { setProblem(failure as ApiError); } finally { setBusy(false); }
  }
  const line = (key: string, name: string, side: string, onPress: () => void) => (
    <Pressable key={key} accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ minHeight: 64, flexDirection: "row", alignItems: "center", gap: 12, borderTopWidth: 1, borderColor: colors.rule, opacity: pressed ? 0.6 : 1 })}>
      <Text numberOfLines={2} style={{ flex: 1, color: colors.ink, fontFamily: font.bold, fontSize: 18 }}>{name}</Text>
      {side ? <Text style={{ color: colors.muted, fontFamily: font.medium, fontSize: 14 }}>{side}</Text> : null}
      <Text style={{ color: colors.blue, fontSize: 24 }}>›</Text>
    </Pressable>
  );
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={flow ? () => { if (!busy) { setFlow(null); setProblem(null); } } : close}>
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable accessibilityLabel={t("Close")} onPress={close} style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, backgroundColor: "rgba(0,0,0,.55)" }} />
        <View accessibilityViewIsModal style={{ maxHeight: "82%", backgroundColor: colors.card, paddingHorizontal: 20, paddingTop: 22, paddingBottom: 20 + insets.bottom, gap: 14 }}>
          <Text style={{ color: colors.ink, fontFamily: font.bold, fontSize: 24, letterSpacing: -0.7 }}>{flow ? flow.name || "StarFlow" : t("Use this idea")}</Text>
          {!flow ? (
            <ScrollView style={{ flexGrow: 0 }}>
              {canCreate && line("create", t("Create a listing"), "", onCreate)}
              {flows?.map((one) => line(one.id, one.name || "StarFlow", one.credits ? t("{count} credits", { count: one.credits }) : "", () => { setPicked([]); setFlow(one); }))}
              {flows === null && <Body muted>{t("Loading…")}</Body>}
              {flows?.length === 0 && <View style={{ borderTopWidth: 1, borderColor: colors.rule, paddingTop: 14 }}><Body muted>{t("No flow of {shop} starts from a product yet. Build one on starscale.app.", { shop })}</Body></View>}
            </ScrollView>
          ) : (
            <>
              {flow.choose && <Body>{t("Choose 1 to 4 photos to work from.")}</Body>}
              {flow.choose && (
                <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  {photos.map((path, index) => {
                    const on = picked.includes(path);
                    return (
                      <Pressable key={path} accessibilityRole="checkbox" accessibilityLabel={t("Image {count}", { count: index + 1 })} accessibilityState={{ checked: on, disabled: !on && picked.length >= 4 }} disabled={!on && picked.length >= 4} onPress={() => setPicked((now) => now.includes(path) ? now.filter((item) => item !== path) : now.length < 4 ? [...now, path] : now)} style={{ width: "31%", aspectRatio: 1, borderWidth: 3, borderColor: on ? colors.blue : "transparent", opacity: !on && picked.length >= 4 ? 0.4 : 1 }}>
                        <Image source={{ uri: marketShot(path), headers: authHeader() }} style={{ flex: 1, backgroundColor: "#050A22" }} />
                        {on && <View style={{ position: "absolute", top: 0, right: 0, width: 26, height: 26, alignItems: "center", justifyContent: "center", backgroundColor: colors.blue }}><Text style={{ color: colors.onBlue, fontFamily: font.bold, fontSize: 14 }}>{picked.indexOf(path) + 1}</Text></View>}
                      </Pressable>
                    );
                  })}
                </ScrollView>
              )}
              {problem && <Failure error={problem} retry={() => void launch()} />}
              <Body muted>{shop}</Body>
              <Button label={flow.credits ? t("Launch · {count} credits at most", { count: flow.credits }) : t("Launch")} busy={busy} disabled={Boolean(flow.choose) && !picked.length} onPress={launch} />
              <Button label={t("Back")} kind="quiet" disabled={busy} onPress={() => { setFlow(null); setProblem(null); }} />
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}
