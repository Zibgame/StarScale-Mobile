import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, TextInput } from "react-native";
import { Body, Bones, Button, Confirm, Failure, Page, Problem } from "@/components/ui";
import { api, type ApiError } from "@/lib/api";
import { fileKinds, type FileItem, type FileKind } from "@/lib/files";
import { font, usePrefs } from "@/lib/prefs";
import { useShops } from "@/lib/shops";
import { useData } from "@/lib/useData";

/** One text of the library, to read, correct or write. It belongs to the shop named in the address. */
export default function File() {
  const { t, colors, buzz } = usePrefs();
  const { shop: at, id, kind = "note" } = useLocalSearchParams<{ shop: string; id?: string; kind?: FileKind }>();
  const { shops } = useShops(), shop = shops.find((one) => one.id === at), router = useRouter();
  const state = useData<FileItem & { content?: string | null }>(shop && id ? `/api/mobile/v1/library?shop=${shop.id}&item=${id}` : null), item = state.data;
  const [name, setName] = useState<string | null>(id ? null : ""), [content, setContent] = useState<string | null>(id ? null : ""), [problem, setProblem] = useState<ApiError | null>(null), [leaving, setLeaving] = useState(false);
  useEffect(() => { if (item) { setName((now) => now ?? item.name); setContent((now) => now ?? item.link ?? item.content ?? ""); } }, [item]);
  const link = kind === "link", writes = !id || typeof item?.content === "string", changed = !id || name !== item?.name || (writes && content !== (item?.link ?? item?.content));
  const send = async (body: Record<string, unknown>) => { setProblem(null); try { await api("/api/mobile/v1/library", { body: { shop: at, ...(id ? { id } : {}), ...body } }); buzz("done"); router.back(); } catch (failure) { setProblem(failure as ApiError); setLeaving(false); } };
  const field = { borderWidth: 1, borderColor: colors.rule, backgroundColor: colors.card, paddingHorizontal: 14, color: colors.ink } as const;
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <Page standalone about={`${t(fileKinds[kind]?.one ?? "File")} · ${shop?.name ?? ""}`} footer={content !== null ? <><Problem error={problem} /><Button label={t("Save")} disabled={!changed || (!link && !name?.trim()) || (writes && !content.trim())} onPress={() => send(id ? { action: "change", name, ...(writes && !link ? { content } : {}) } : { action: "add", kind, name: name?.trim(), content: content.trim() })} /></> : undefined}>
        {id && !item && (state.error ? <Failure error={state.error} retry={() => void state.refresh()} /> : <Bones />)}
        {content !== null && <>
          <TextInput value={name ?? ""} onChangeText={setName} maxLength={120} accessibilityLabel={t("Name")} placeholder={t("Name")} placeholderTextColor={colors.muted} style={[field, { minHeight: 58, fontFamily: font.bold, fontSize: 20 }]} />
          {writes ? <TextInput multiline={!link} editable={!(link && id)} autoCapitalize={link ? "none" : "sentences"} value={content} onChangeText={setContent} accessibilityLabel={t("Text")} placeholder={link ? "https://www.etsy.com/listing/…" : t(fileKinds[kind]?.help || "Text")} placeholderTextColor={colors.muted} style={[field, { minHeight: link ? 54 : 320, paddingVertical: 14, textAlignVertical: "top", fontFamily: font.regular, fontSize: 16, lineHeight: 23 }]} /> : <Body muted>{t("This file is read as it is. Only its name can change here.")}</Body>}
          {id && <Button label={t("Remove")} kind="quiet" onPress={() => setLeaving(true)} />}
        </>}
        <Confirm danger visible={leaving} title={t("Remove “{name}”?", { name: item?.name ?? "" })} text={t("Listings already made with it do not change.")} action={t("Remove")} onCancel={() => setLeaving(false)} onConfirm={() => send({ action: "remove" })} />
      </Page>
    </KeyboardAvoidingView>
  );
}
