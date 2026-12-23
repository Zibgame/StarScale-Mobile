import { count as written } from "@/lib/i18n";
import * as FileSystem from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import * as MediaLibrary from "expo-media-library";
import { useIsFocused } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Image, Text, View } from "react-native";
import { Icon } from "@/components/icons";
import { Body, Bones, Button, Card, Choice, Confirm, Empty, Failure, Head, Page, Row, Strip, Tap, Title } from "@/components/ui";
import { api, ApiError, authHeader } from "@/lib/api";
import { API } from "@/lib/config";
import { font, usePrefs } from "@/lib/prefs";
import { useShops } from "@/lib/shops";
import { useData } from "@/lib/useData";
import { uuid } from "@/lib/uuid";

type State = { balance: number; cost_per_image: number; model: string; sets: { id: string; name: string; images: number }[]; jobs: { id: string; state: string; error: string | null; output: string | null; batch: string | null }[] };

/** The photos of a photo set, made with other textures, saved to the phone. */
export default function Photos() {
  const { t, locale, colors } = usePrefs();
  const { shop } = useShops();
  const focused = useIsFocused();
  const state = useData<State>(shop ? `/api/mobile/v1/ai?shop=${shop.id}` : null, focused ? 8_000 : 0);
  const [set, setSet] = useState<string | null>(null);
  const [textures, setTextures] = useState<ImagePicker.ImagePickerAsset[]>([]);
  const [confirm, setConfirm] = useState(false);
  const [problem, setProblem] = useState<ApiError | null>(null);
  const [runs, setRuns] = useState<string[]>([]);
  const [saved, setSaved] = useState("");
  // What was chosen belongs to one shop.
  useEffect(() => { setSet(null); setTextures([]); setRuns([]); setSaved(""); setProblem(null); keys.current = []; }, [shop?.id]);
  // Request keys are made when the textures are chosen: confirming twice can only ever start the same runs once.
  const keys = useRef<string[]>([]);

  const data = state.data;
  const chosen = data?.sets.find((item) => item.id === set) ?? (data?.sets.length === 1 ? data.sets[0] : undefined);
  const images = (chosen?.images ?? 0) * textures.length;
  const cost = images * (data?.cost_per_image ?? 0);

  async function pick() {
    const answer = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsMultipleSelection: true, selectionLimit: 10, quality: 1 });
    if (answer.canceled) return;
    setTextures(answer.assets);
    keys.current = answer.assets.map(() => uuid());
  }

  async function start() {
    if (!shop || !chosen) return;
    setProblem(null);
    const started: string[] = [];
    try {
      for (let index = 0; index < textures.length; index++) {
        const form = new FormData();
        form.append("shop", shop.id); form.append("action", "upload");
        form.append("file", { uri: textures[index]!.uri, name: `texture-${index}.jpg`, type: textures[index]!.mimeType ?? "image/jpeg" } as unknown as Blob);
        const asset = await api<{ id: string }>("/api/mobile/v1/ai", { form });
        const run = new FormData();
        run.append("shop", shop.id); run.append("action", "generate"); run.append("set", chosen.id); run.append("texture", asset.id);
        run.append("request_key", keys.current[index]!); run.append("expected_cost", String(chosen.images * (data?.cost_per_image ?? 0)));
        await api("/api/mobile/v1/ai", { form: run });
        started.push(keys.current[index]!);
      }
      setRuns((before) => [...before, ...started]);
      setTextures([]); keys.current = [];
    } catch (failure) {
      setProblem(failure as ApiError);
      setRuns((before) => [...before, ...started]);
    } finally {
      setConfirm(false);
      void state.refresh();
    }
  }

  const mine = data?.jobs.filter((job) => job.batch && runs.includes(job.batch)) ?? [];
  const count = (name: string) => (mine.length ? mine : data?.jobs ?? []).filter((job) => name === "active" ? job.state === "queued" || job.state === "running" : job.state === name).length;

  async function save() {
    const permission = await MediaLibrary.requestPermissionsAsync(true);
    if (!permission.granted || !shop) return setSaved(t("Allow photo access to save the images."));
    let saved = 0;
    for (const job of (mine.length ? mine : data?.jobs ?? []).filter((item) => item.state === "done" && item.output).slice(0, 20)) {
      const file = new FileSystem.File(FileSystem.Paths.cache, `starscale-${job.output}.png`);
      const download = await FileSystem.File.downloadFileAsync(`${API}/api/mobile/v1/ai?shop=${shop.id}&asset=${job.output}`, file, { headers: authHeader(), idempotent: true }).catch(() => null);
      if (download) { await MediaLibrary.saveToLibraryAsync(download.uri); saved++; }
    }
    setSaved(t("{count} photos saved to the gallery.", { count: saved }));
  }

  const progress = mine.length ? count("done") / mine.length : 0;
  return (
    <Page refresh={state.refresh} footer={data && data.sets.length > 0 ? (
      <View style={{ gap: 8 }}>
        {cost > data.balance && <Text style={{ color: colors.danger, fontFamily: font.bold, fontSize: 15 }}>{t("Not enough credits. Add some on starscale.app.")}</Text>}
        <Button label={!textures.length ? t("Choose textures") : !chosen ? t("Choose a photo set") : `${t("{count} photos", { count: images })} · ${t("{count} credits", { count: cost })}`} disabled={textures.length > 0 && (!images || cost > data.balance)} onPress={textures.length ? () => setConfirm(true) : pick} />
        <Text style={{ color: colors.muted, fontFamily: font.regular, fontSize: 13, textAlign: "center" }}>{t("Balance: {count} credits.", { count: written(locale, data.balance) })}</Text>
      </View>
    ) : undefined}>
      <Title>{t("Listing photos")}</Title>
      {!data && (state.error ? <Failure error={state.error} retry={() => void state.refresh()} /> : <Bones />)}
      {data && data.sets.length === 0 && <Empty text={t("This shop has no photo set yet. Build one on starscale.app, AI Listings.")} />}
      {data && data.sets.length > 0 && <>
        <Head side={textures.length ? t("Change textures") : undefined} onSide={() => void pick()}>{t("Textures")}</Head>
        <Strip gap={10}>
          {textures.map((asset) => <Image key={asset.uri} source={{ uri: asset.uri }} style={{ width: 116, height: 116 }} />)}
          {!textures.length && <Tap label={t("Choose textures")} onPress={() => void pick()} style={{ width: 116, height: 116, alignItems: "center", justifyContent: "center", backgroundColor: colors.blue }}><Icon name="create" color={colors.onBlue} size={40} /></Tap>}
        </Strip>
        <Head>{t("Photo set")}</Head>
        <Row>{data.sets.map((item) => <Choice key={item.id} label={`${item.name} · ${t("{count} photos", { count: item.images })}`} on={chosen?.id === item.id} onPress={() => setSet(item.id)} />)}</Row>
      </>}
      {problem && <Failure error={problem} retry={() => setProblem(null)} />}
      {data && (mine.length > 0 || runs.length > 0) && (
        <Card>
          <Text accessibilityLiveRegion="polite" style={{ color: colors.ink, fontFamily: font.bold, fontSize: 20, lineHeight: 26 }}>{t("{done} done · {active} in progress · {failed} failed", { done: count("done"), active: count("active"), failed: count("failed") })}</Text>
          <View style={{ height: 8, backgroundColor: colors.rule }}><View style={{ height: 8, width: `${progress * 100}%`, backgroundColor: colors.blue }} /></View>
          <Button label={t("Save finished photos to the gallery")} kind="quiet" disabled={count("done") === 0} onPress={save} />
          {saved ? <Body muted>{saved}</Body> : null}
        </Card>
      )}
      <Confirm visible={confirm} title={t("Generate {count} photos?", { count: images })} text={t("This spends {count} credits from your balance on {shop}. Credits of failed photos are refunded.", { count: cost, shop: shop?.name ?? "" })} action={t("Spend {count} credits", { count: cost })} onCancel={() => setConfirm(false)} onConfirm={start} />
    </Page>
  );
}
