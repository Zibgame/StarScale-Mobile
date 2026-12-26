// The notification of a sale as this phone shows it, drawn from the seller's design. Every piece can be touched: it opens what changes it.
// Round corners here are Android's: this is a picture of the phone.
import type { ReactNode } from "react";
import { Image, Pressable, Text, View } from "react-native";
import { Fluid } from "@/components/Fluid";
import { Symbol } from "@/components/ui";
import { fieldsOf, isPlain, lineOf, shownBig, shownLogo, shownRight, type Parts } from "@/lib/notice";
import { font, usePrefs } from "@/lib/prefs";
import type { Notice } from "@/lib/settings-rules";

export const PARTS = ["logo", "title", "body", "right", "big", "color"] as const;
export type Part = (typeof PARTS)[number];
export const partNames: Record<Part, string> = { logo: "Logo", title: "Title", body: "Text", right: "Right", big: "Picture", color: "Colour" };
export type NoticeData = { parts: Parts; items: number; country: string | null; shop: string | null; photo: string | null; images: { id: string; url: string }[]; usual: string | null; phones: number; ready: number };

export const flagUrl = (country: string | null) => `https://starscale.app/dashboard/flags/${(country ?? "FR").toLowerCase()}.png`;
export function Shot({ uri, width, height = width, round = 0 }: { uri: string | null; width: number | "100%"; height?: number | "100%"; round?: number }) {
  return uri ? <Image source={{ uri }} resizeMode="cover" style={{ width, height, borderRadius: round, borderWidth: 1, borderColor: "rgba(0,0,0,.1)" }} /> : <View style={{ width, height, borderRadius: round, backgroundColor: "#3064FF" }} />;
}
export function AppMark({ size }: { size: number }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: "#050B28", alignItems: "center", justifyContent: "center" }}><Symbol size={size * 0.62} /></View>;
}

export function NoticePreview({ design, data, open, dark, part, onPart }: { design: Notice; data: NoticeData; open: boolean; dark: boolean; part: Part; onPart: (part: Part) => void }) {
  const { t } = usePrefs();
  const fields = fieldsOf(design, data.items), parts = { ...data.parts, words: design.words.trim() };
  const pick = (what: string, image: string | null) => (what === "flag" ? flagUrl(data.country) : what === "image" ? data.images.find((one) => one.id === image)?.url ?? null : data.photo);
  const logo = shownLogo(design), right = shownRight(design), big = shownBig(design), usual = isPlain(design) ? data.usual : null;
  const ink = dark ? "#F4F4F6" : "#17181C", soft = dark ? "#B9BAC2" : "#5C5E68", card = dark ? "#25262B" : "#FBFBFD";
  const zone = (name: Part, round: number, children: ReactNode, wide = false) => (
    <Pressable accessibilityRole="button" accessibilityLabel={t(partNames[name])} accessibilityState={{ selected: part === name }} onPress={() => onPart(name)} hitSlop={4} style={{ borderWidth: 2, borderColor: part === name ? "#2047FD" : "transparent", borderRadius: round, padding: 2, ...(wide ? { alignSelf: "stretch" } : {}) }}>{children}</Pressable>
  );
  const dashed = { borderWidth: 1, borderStyle: "dashed", borderColor: soft, alignItems: "center", justifyContent: "center" } as const;
  return (
    <View style={{ overflow: "hidden", paddingHorizontal: 12, paddingVertical: 26, backgroundColor: "#142CB3" }}>
      <Fluid style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }} />
      <View style={{ borderRadius: 26, backgroundColor: card, padding: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
          {zone("logo", 27, logo === "app" ? <AppMark size={42} /> : <View><Shot uri={pick(logo, design.logoImage)} width={42} round={21} /><View style={{ position: "absolute", right: -5, bottom: -5, borderWidth: 2, borderColor: card, borderRadius: 12 }}><AppMark size={18} /></View></View>)}
          <View style={{ flex: 1, minWidth: 0 }}>
            {zone("title", 6, <Text numberOfLines={open ? undefined : 1} style={{ color: ink, fontFamily: font.bold, fontSize: 15, lineHeight: 20 }}>{lineOf(fields.title, parts) || t("Title")}</Text>, true)}
            {zone("body", 6, <Text numberOfLines={open ? undefined : 1} style={{ color: soft, fontFamily: font.regular, fontSize: 14, lineHeight: 19 }}>{lineOf(fields.body, parts) || t("No text")}</Text>, true)}
          </View>
          {zone("right", 13, right === "none" && !usual ? <View style={{ ...dashed, width: 44, height: 44, borderRadius: 10, opacity: 0.6 }}><Text style={{ color: soft, fontSize: 18 }}>+</Text></View> : <Shot uri={usual ?? pick(right, design.rightImage)} width={44} round={10} />)}
        </View>
        {open && <View style={{ marginTop: 8 }}>{zone("big", 16, big === "none" && !usual ? <View style={{ ...dashed, height: 52, borderRadius: 14, opacity: 0.7 }}><Text style={{ color: soft, fontFamily: font.medium, fontSize: 14 }}>+ {t("Large picture")}</Text></View> : <View style={{ aspectRatio: 2 }}><Shot uri={usual ?? pick(big, design.bigImage)} width="100%" height="100%" round={14} /></View>, true)}</View>}
      </View>
    </View>
  );
}
