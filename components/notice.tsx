// The notification of a sale as this phone shows it, drawn from the seller's design. Every piece can be touched: it opens what changes it.
// Round corners here are Android's: this is a picture of the phone.
import type { ReactNode } from "react";
import { Image, Pressable, Text, View } from "react-native";
import { Fluid } from "@/components/Fluid";
import { Icon } from "@/components/icons";
import { Symbol } from "@/components/ui";
import { fieldsOf, isPlain, lineOf, pictures, shownBig, shownLogo, shownRight, type Parts } from "@/lib/notice";
import { font, usePrefs } from "@/lib/prefs";
import type { Notice } from "@/lib/settings-rules";
import { partNames } from "@/lib/settings-words";

export const PARTS = ["logo", "title", "body", "right", "big", "color"] as const;
export type Part = (typeof PARTS)[number];
export type NoticeData = { parts: Parts; items: number; country: string | null; shop: string | null; photo: string | null; images: { id: string; url: string }[]; amounts?: Record<"paid" | "received" | "profit", { amount: string; noCost: boolean }>; usual: string | null; phones: number; ready: number };

export const flagUrl = (country: string | null) => `https://starscale.app/dashboard/flags/${(country ?? "FR").toLowerCase()}.png`;
export function Shot({ uri, width, height = width, round = 0 }: { uri: string | null; width: number | "100%"; height?: number | "100%"; round?: number }) {
  return uri ? <Image source={{ uri }} resizeMode="cover" style={{ width, height, borderRadius: round, borderWidth: 1, borderColor: "rgba(0,0,0,.1)" }} /> : <View style={{ width, height, borderRadius: round, backgroundColor: "#3064FF" }} />;
}
export function AppMark({ size }: { size: number }) {
  return <View style={{ width: size, height: size, borderRadius: size * 0.36, backgroundColor: "#050B28", alignItems: "center", justifyContent: "center" }}><Symbol size={size * 0.62} /></View>;
}

export function NoticePreview({ design, data, open, dark, part, onPart, still }: { design: Notice; data: NoticeData; open: boolean; dark: boolean; part: Part; onPart: (part: Part) => void; /** Only shown: no empty place to fill. */ still?: boolean }) {
  const { t } = usePrefs();
  const fields = fieldsOf(design, data.items), parts = { ...data.parts, words: design.words.trim() };
  const pick = (what: string, image: string | null) => (what === "flag" ? flagUrl(data.country) : what === "image" ? data.images.find((one) => one.id === image)?.url ?? null : data.photo);
  const logo = shownLogo(design), places = pictures(design), usual = isPlain(design) ? data.usual : null;
  const shot = (from: "right" | "big" | null) => usual ?? (from === "big" ? pick(shownBig(design), design.bigImage) : from === "right" ? pick(shownRight(design), design.rightImage) : null);
  const ink = dark ? "#F4F4F6" : "#17181C", soft = dark ? "#B9BAC2" : "#5C5E68", card = dark ? "#25262B" : "#FBFBFD";
  const zone = (name: Part, round: number, children: ReactNode, wide = false) => (
    <Pressable accessibilityRole="button" accessibilityLabel={t(partNames[name])} accessibilityState={{ selected: part === name }} onPress={() => onPart(name)} hitSlop={4} style={{ borderWidth: 2, borderColor: part === name ? "#2047FD" : "transparent", borderRadius: round, padding: 2, ...(wide ? {} : { alignSelf: "flex-start" }), ...(wide ? { alignSelf: "stretch" } : {}) }}>{children}</Pressable>
  );
  const dashed = { borderWidth: 1, borderStyle: "dashed", borderColor: soft, alignItems: "center", justifyContent: "center" } as const;
  const text = zone("body", 6, <Text numberOfLines={open ? undefined : 2} style={{ color: ink, fontFamily: font.regular, fontSize: 13.5, letterSpacing: -0.2, lineHeight: 19 }}>{lineOf(fields.body, parts) || t("No text")}</Text>, true);
  return (
    <View style={{ overflow: "hidden", paddingHorizontal: 12, paddingVertical: 26, backgroundColor: "#142CB3" }}>
      <Fluid style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }} />
      <View style={{ borderRadius: 28, backgroundColor: card, paddingVertical: 12, paddingLeft: 12, paddingRight: 14 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ alignSelf: "flex-start" }}>{zone("logo", 20, logo === "app" ? <AppMark size={46} /> : <View><Shot uri={pick(logo, design.logoImage)} width={46} round={16} /><View style={{ position: "absolute", right: -4, bottom: -4 }}><AppMark size={23} /></View></View>)}</View>
          <View style={{ flex: 1, minWidth: 0 }}>
            {open && <Text style={{ color: ink, fontFamily: font.bold, fontSize: 13, lineHeight: 18, paddingLeft: 4 }}>StarScale  <Text style={{ color: soft, fontFamily: font.regular }}>9:41</Text></Text>}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <View style={{ flexShrink: 1 }}>{zone("title", 6, <Text numberOfLines={open ? undefined : 1} style={{ color: ink, fontFamily: font.bold, fontSize: 13, letterSpacing: -0.35, lineHeight: 20 }}>{lineOf(fields.title, parts) || t("Title")}</Text>)}</View>
              {!open && <Text style={{ color: soft, fontFamily: font.regular, fontSize: 11.5 }}>9:41</Text>}
            </View>
            {!(open && places.talk && places.big) && text}
          </View>
          {!(open && places.talk) && !(still && !places.right && !usual) && zone(places.right ?? "right", 11, !places.right && !usual ? <View style={{ ...dashed, width: 40, height: 40, borderRadius: 8, opacity: 0.6 }}><Text style={{ color: soft, fontSize: 18 }}>+</Text></View> : <Shot uri={shot(places.right)} width={40} round={8} />)}
          <View style={{ alignSelf: open ? "flex-start" : "center", paddingTop: open ? 3 : 0 }}><Icon name={open ? "up" : "down"} color={soft} size={15} /></View>
        </View>
        {open && <View style={{ marginTop: 6, marginLeft: 58, marginRight: 22 }}>
          {!(still && !places.big && !usual) && zone(places.big ?? "big", 16, !places.big && !usual ? <View style={{ ...dashed, height: 48, borderRadius: 14, opacity: 0.7 }}><Text style={{ color: soft, fontFamily: font.medium, fontSize: 14 }}>+ {t("Large picture")}</Text></View> : places.talk ? <Shot uri={shot(places.big)} width={96} round={10} /> : <View style={{ height: 190 }}><Shot uri={shot(places.big)} width="100%" height="100%" round={14} /></View>, !places.talk || !places.big)}
          {places.talk && places.big ? text : null}
        </View>}
      </View>
    </View>
  );
}
