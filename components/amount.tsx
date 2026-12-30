// Which amount the notification of a sale shows on this phone: the seller touches a choice and the notification above follows.
import { useState } from "react";
import { Linking, ScrollView, Text, View } from "react-native";
import { NoticePreview, type NoticeData } from "@/components/notice";
import { Body, Button, Sheet, Tap } from "@/components/ui";
import { amountFor, shownAs, useAlertPrefs } from "@/lib/alertPrefs";
import { AMOUNT_CHOICES, type AmountChoice } from "@/lib/settings-rules";
import { font, usePrefs } from "@/lib/prefs";
import { useData } from "@/lib/useData";

export const amountNames: Record<AmountChoice, string> = { paid: "What the buyer paid", received: "What Etsy leaves you", profit: "Your profit" };
const amountHelp: Record<AmountChoice, string> = {
  paid: "The total of the order.",
  received: "After Etsy’s fees. It is an estimate from your shop’s own rates: Etsy writes the fees after the sale, and Offsite Ads are not counted.",
  profit: "After Etsy’s fees and your product cost, an estimate. If a product has no cost, the alert shows what Etsy leaves you.",
};

/** `shop`: the choice of one shop on this phone; without it, of all of them. */
export function AmountSheet({ visible, shop, preview, onClose, onChosen }: { visible: boolean; shop?: string; /** The shop whose last sale is shown. */ preview?: string; onClose: () => void; onChosen: () => void }) {
  const { t, colors, settings, set, buzz, dark } = usePrefs();
  const { prefs, update } = useAlertPrefs();
  const [open, setOpen] = useState(false);
  const { data } = useData<NoticeData>(visible && preview ? `/api/mobile/v1/notice?shop=${preview}` : null);
  const own = shop ? prefs.shops[shop]?.amount : undefined, chosen = amountFor(prefs, settings, shop);
  const choose = (amount: AmountChoice | undefined) => {
    buzz("tick");
    if (!shop) return void set({ saleAmount: amount! });
    update((before) => ({ ...before, shops: { ...before.shops, [shop]: { ...before.shops[shop], amount } } }));
    onChosen();
  };
  const row = (key: string, name: string, help: string | null, on: boolean, onPress: () => void) => (
    <Tap key={key} role="radio" state={{ checked: on }} label={name} onPress={onPress} style={{ borderWidth: on ? 2 : 1, borderColor: on ? colors.blue : colors.rule, paddingHorizontal: 14, paddingVertical: 12, gap: 4 }}>
      <Text style={{ color: on ? colors.blue : colors.ink, fontFamily: font.bold, fontSize: 16 }}>{name}</Text>
      {help ? <Text style={{ color: colors.muted, fontFamily: font.regular, fontSize: 14, lineHeight: 19 }}>{help}</Text> : null}
    </Tap>
  );
  const sample = data?.amounts?.[chosen];
  return (
    <Sheet visible={visible} title={t("Amount shown")} onClose={onClose}>
      <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 10 }}>
        {data ? <NoticePreview still design={settings.notice} data={shownAs(data, chosen, settings.notice.title, settings.saleDot)} open={open} dark={dark} part="color" onPart={() => setOpen(!open)} /> : null}
        {shop ? row("like", t("Like the others"), null, !own, () => choose(undefined)) : null}
        {AMOUNT_CHOICES.map((amount) => row(amount, t(amountNames[amount]), t(amountHelp[amount]), shop ? own === amount : chosen === amount, () => choose(amount)))}
        {chosen === "profit" && (sample?.noCost ?? false) ? (
          <View style={{ gap: 8 }}>
            <Body style={{ color: colors.warn }}>{t("This sale has a product without a cost.")}</Body>
            <Button label={`${t("Add the costs on starscale.app")} ↗`} kind="quiet" onPress={() => Linking.openURL("https://starscale.app/dashboard/insights")} />
          </View>
        ) : null}
      </ScrollView>
      <Button label={t("Done")} onPress={onClose} />
    </Sheet>
  );
}
