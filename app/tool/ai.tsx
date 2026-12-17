import * as FileSystem from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import * as MediaLibrary from "expo-media-library";
import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { Image, Text, View } from "react-native";
import { Body, Button, Card, Choice, Confirm, Failure, Label, Page, Row, Title } from "@/components/ui";
import { api, ApiError, authHeader } from "@/lib/api";
import { API } from "@/lib/config";
import { font, usePrefs } from "@/lib/prefs";
import { useShops } from "@/lib/shops";
import { useData } from "@/lib/useData";
import { uuid } from "@/lib/uuid";

type State = { balance: number; cost_per_image: number; model: string; sets: { id: string; name: string; images: number }[]; jobs: { id: string; state: string; error: string | null; output: string | null; batch: string | null }[] };

export default function AiListings() {
  const { t, colors } = usePrefs();
  const { shop } = useShops();
  const router = useRouter();
  const state = useData<State>(shop ? `/api/mobile/v1/ai?shop=${shop.id}` : null, 6000);
  const [set, setSet] = useState<string | null>(null);
  const [textures, setTextures] = useState<ImagePicker.ImagePickerAsset[]>([]);
  const [confirm, setConfirm] = useState(false);
  const [problem, setProblem] = useState<ApiError | null>(null);
  const [runs, setRuns] = useState<string[]>([]);
  const [saved, setSaved] = useState("");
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

  return (
    <Page standalone refresh={() => void state.refresh()}>
      <Title accent={t("Listings")}>{t("AI")}</Title>
      <Body muted>{shop?.name}</Body>
      {state.error && !data && <Failure error={state.error} retry={() => void state.refresh()} />}
      {data && data.sets.length === 0 && <Card><Body>{t("This shop has no photo set yet. Build one on starscale.app, AI Listings.")}</Body></Card>}
      {data && data.sets.length > 0 && (
        <>
          <Card>
            <Label>{t("1 · Photo set")}</Label>
            <Row>{data.sets.map((item) => <Choice key={item.id} label={`${item.name} · ${item.images}`} on={chosen?.id === item.id} onPress={() => setSet(item.id)} />)}</Row>
          </Card>
          <Card>
            <Label>{t("2 · Textures")}</Label>
            <Row>{textures.map((asset) => <Image key={asset.uri} source={{ uri: asset.uri }} style={{ width: 64, height: 64 }} />)}</Row>
            <Button label={textures.length ? t("Change textures") : t("Choose textures")} kind="quiet" onPress={pick} />
          </Card>
          <Card>
            <Label>{t("3 · Cost")}</Label>
            <Text style={{ color: colors.ink, fontFamily: font.bold, fontSize: 28, letterSpacing: -0.8 }}>{t("{count} photos", { count: images })} · {t("{count} credits", { count: cost })}</Text>
            <Body muted>{t("Balance: {count} credits.", { count: data.balance })}</Body>
            {cost > data.balance && <Text style={{ color: colors.danger, fontFamily: font.bold }}>{t("Not enough credits. Add some on starscale.app.")}</Text>}
            <Button label={t("Generate")} disabled={!images || cost > data.balance} onPress={() => setConfirm(true)} />
          </Card>
        </>
      )}
      {problem && <Failure error={problem} retry={() => setProblem(null)} />}
      {data && (mine.length > 0 || runs.length > 0) && (
        <Card>
          <Label>{t("Progress")}</Label>
          <Text style={{ color: colors.ink, fontFamily: font.bold, fontSize: 20 }}>{t("{done} done · {active} in progress · {failed} failed", { done: count("done"), active: count("active"), failed: count("failed") })}</Text>
          <Button label={t("Save finished photos to the gallery")} kind="quiet" disabled={count("done") === 0} onPress={save} />
          {saved ? <Body muted>{saved}</Body> : null}
        </Card>
      )}
      <Button label={t("Back")} kind="quiet" onPress={() => router.back()} />
      <Confirm visible={confirm} title={t("Generate {count} photos?", { count: images })} text={t("This spends {count} credits from your balance on {shop}. Credits of failed photos are refunded.", { count: cost, shop: shop?.name ?? "" })} action={t("Spend {count} credits", { count: cost })} onCancel={() => setConfirm(false)} onConfirm={start} />
    </Page>
  );
}
