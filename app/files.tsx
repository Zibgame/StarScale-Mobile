import * as DocumentPicker from "expo-document-picker";
import { useIsFocused, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Icon } from "@/components/icons";
import { Bones, Button, Choice, Empty, Failure, Line, Page, Problem, Sheet, Strip, Tap, Title } from "@/components/ui";
import { api, type ApiError } from "@/lib/api";
import { usePrefs } from "@/lib/prefs";
import { fileKinds, type FileItem, type FileKind } from "@/lib/files";
import { useShops } from "@/lib/shops";
import { useData } from "@/lib/useData";

/** What the AI reads before it writes for this shop: instructions, keywords, notes, links. */
export default function Files() {
  const { t, colors, buzz } = usePrefs();
  const { shop } = useShops();
  const router = useRouter(), focused = useIsFocused();
  const state = useData<{ items: FileItem[] }>(shop ? `/api/mobile/v1/library?shop=${shop.id}` : null, focused ? 60_000 : 0);
  const [kind, setKind] = useState<FileKind | null>(null), [adding, setAdding] = useState(false), [problem, setProblem] = useState<ApiError | null>(null);
  const all = [...(state.data?.items ?? [])].sort((a, b) => Number(b.favorite) - Number(a.favorite) || Date.parse(b.updated) - Date.parse(a.updated)), used = (Object.keys(fileKinds) as FileKind[]).filter((one) => all.some((item) => item.kind === one)), shown = all.filter((item) => !kind || item.kind === kind);
  async function send(work: () => Promise<unknown>) { setProblem(null); try { await work(); buzz("done"); } catch (failure) { setProblem(failure as ApiError); } await state.refresh(); }
  async function upload() {
    const answer = await DocumentPicker.getDocumentAsync({ type: ["text/*", "application/pdf", "image/*", "text/csv"], copyToCacheDirectory: true }), file = answer.assets?.[0];
    if (!file || !shop) return;
    setAdding(false);
    const form = new FormData();
    form.append("shop", shop.id); form.append("file", { uri: file.uri, name: file.name, type: file.mimeType ?? "text/plain" } as unknown as Blob);
    await send(() => api("/api/mobile/v1/library", { form }));
  }
  const add = (one: FileKind) => { setAdding(false); router.push({ pathname: "/file", params: { shop: shop!.id, kind: one } }); };
  return (
    <Page standalone about={shop?.name} refresh={state.refresh} footer={<Button label={t("Add")} onPress={() => setAdding(true)} />}>
      <Title>{t("Prompts and files")}</Title>
      {used.length > 1 && <Strip><Choice label={t("All")} on={!kind} onPress={() => setKind(null)} />{used.map((one) => <Choice key={one} label={t(fileKinds[one].many)} on={kind === one} onPress={() => setKind(one)} />)}</Strip>}
      <Problem error={problem} />
      {!state.data && (state.error ? <Failure error={state.error} retry={() => void state.refresh()} /> : <Bones />)}
      {state.data && !all.length && <Empty text={t("Nothing yet. Add your SEO prompt or a keyword list: every new listing can use it.")} />}
      <View>{shown.map((item, index) => <Line key={item.id} first={!index} title={item.name} text={`${t(fileKinds[item.kind]?.one ?? "File")}${item.keywords ? ` · ${t("{count} keywords", { count: item.keywords })}` : ""}`} onPress={() => router.push({ pathname: "/file", params: { shop: shop!.id, id: item.id, kind: item.kind } })}
        right={<Tap role="checkbox" state={{ checked: item.favorite }} label={`${t("Favourite")}, ${item.name}`} onPress={() => { buzz("tick"); void send(() => api("/api/mobile/v1/library", { body: { shop: shop!.id, action: "change", id: item.id, favorite: !item.favorite } })); }} style={{ width: 48, height: 48, alignItems: "center", justifyContent: "center" }}><Icon name="star" color={item.favorite ? colors.blue : colors.muted} fill={item.favorite} size={22} /></Tap>} />)}</View>
      <Sheet visible={adding} title={t("Add")} onClose={() => setAdding(false)}>
        <View>{(["prompt", "keywords", "note", "link"] as const).map((one, index) => <Line key={one} first={!index} title={t(fileKinds[one].one)} text={t(fileKinds[one].help)} onPress={() => add(one)} />)}<Line title={t("From a file")} text={t("Text, CSV or PDF, 5 MB at most")} onPress={() => void upload()} /></View>
      </Sheet>
    </Page>
  );
}
