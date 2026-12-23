import AsyncStorage from "@react-native-async-storage/async-storage";
import { fetch as streamFetch } from "expo/fetch";
import * as FileSystem from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import * as MediaLibrary from "expo-media-library";
import { useEffect, useState } from "react";
import { Image, Text, View } from "react-native";
import { Body, Button, Choice, Head, Page, Row, Title } from "@/components/ui";
import { authHeader } from "@/lib/api";
import { API } from "@/lib/config";
import { font, usePrefs } from "@/lib/prefs";

const profiles = ["light", "balanced", "aggressive", "max"] as const;
type Profile = (typeof profiles)[number];
type Item = { uri: string; name: string; state: "waiting" | "working" | "done" | "failed"; note?: string };

export default function CleanDrop() {
  const { t, colors, buzz } = usePrefs();
  const [profile, setProfile] = useState<Profile>("balanced");
  const [items, setItems] = useState<Item[]>([]);
  const [running, setRunning] = useState(false);
  useEffect(() => { void AsyncStorage.getItem("cleandrop-profile").then((value) => { if (profiles.includes(value as Profile)) setProfile(value as Profile); }); }, []);
  const choose = (next: Profile) => { setProfile(next); void AsyncStorage.setItem("cleandrop-profile", next); };
  const label = (item: Profile) => ({ light: t("Gentle"), balanced: t("Balanced"), aggressive: t("Aggressive"), max: t("Maximum") })[item];
  const update = (index: number, change: Partial<Item>) => setItems((before) => before.map((item, at) => (at === index ? { ...item, ...change } : item)));

  async function pick() {
    const answer = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsMultipleSelection: true, selectionLimit: 8, quality: 1 });
    if (!answer.canceled) setItems(answer.assets.map((asset, index) => ({ uri: asset.uri, name: asset.fileName ?? `image-${index + 1}.jpg`, state: "waiting" as const })));
  }

  async function run() {
    const permission = await MediaLibrary.requestPermissionsAsync(true);
    if (!permission.granted) return;
    setRunning(true);
    for (let index = 0; index < items.length; index++) {
      if (items[index]!.state === "done") continue;
      update(index, { state: "working" });
      try {
        const source = new FileSystem.File(items[index]!.uri);
        const bytes = await source.bytes();
        const answer = await streamFetch(`${API}/api/mobile/v1/clean-drop?profile=${profile}`, { method: "POST", headers: { ...authHeader(), "content-type": "application/octet-stream", "x-cleandrop-bytes": String(bytes.byteLength) }, body: bytes });
        if (!answer.ok) throw new Error(answer.status === 413 ? t("Too large (48 MB max).") : answer.status === 429 ? t("Busy. Try again in a moment.") : answer.status === 403 ? t("CleanDrop is not available on this account.") : t("Could not clean this image."));
        const out = new FileSystem.File(FileSystem.Paths.cache, `cleandrop-${Date.now()}-${index}.${(answer.headers.get("content-type") ?? "").includes("png") ? "png" : "jpg"}`);
        out.create();
        out.write(new Uint8Array(await answer.arrayBuffer()));
        await MediaLibrary.saveToLibraryAsync(out.uri);
        update(index, { state: "done" });
      } catch (failure) {
        update(index, { state: "failed", note: (failure as Error).message });
      }
    }
    setRunning(false); buzz("done");
  }

  const done = items.filter((item) => item.state === "done").length, over = items.length > 0 && done === items.length;
  return (
    <Page footer={<Button label={!items.length || over ? t("Choose images") : t("Clean {count} images", { count: items.length - done })} busy={running} onPress={!items.length || over ? pick : run} />}>
      <Title>CleanDrop</Title>
      <Body muted>{t("Removes what identifies an image, then saves the clean copy to your gallery.")}</Body>
      <Head>{t("Profile")}</Head>
      <Row>{profiles.map((item) => <Choice key={item} label={label(item)} on={profile === item} onPress={() => choose(item)} />)}</Row>
      {items.length > 0 && <>
        <Head side={running || over ? undefined : t("Change images")} onSide={() => void pick()}>{t("Images")}</Head>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>{items.map((item) => (
          <View key={item.uri} accessible accessibilityLabel={item.name} style={{ width: "31%", gap: 6 }}>
            <Image source={{ uri: item.uri }} style={{ width: "100%", aspectRatio: 1, opacity: item.state === "done" ? 1 : 0.6 }} />
            <Text style={{ color: item.state === "done" ? colors.ok : item.state === "failed" ? colors.danger : colors.muted, fontFamily: font.bold, fontSize: 14 }}>{item.state === "done" ? t("Saved") : item.state === "working" ? t("Working…") : item.state === "failed" ? item.note : t("Waiting")}</Text>
          </View>
        ))}</View>
      </>}
    </Page>
  );
}
