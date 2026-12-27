import { useEffect } from "react";
import { AppState } from "react-native";
import { homeWidgets } from "@/modules/home-widgets";
import { currentToken } from "./api";
import { useAuth } from "./auth";
import { API } from "./config";
import { usePrefs } from "./prefs";
import { useShops } from "./shops";

/** Keeps the home-screen widgets in step with the app: the account, the language, the shop, and a fresh look each time the app is left. */
export function useHomeWidgets() {
  const { status } = useAuth(), { locale } = usePrefs(), { shop } = useShops();
  useEffect(() => {
    if (!homeWidgets || process.env.EXPO_PUBLIC_DEMO === "1") return;
    const token = currentToken();
    if (status === "out") void homeWidgets.disconnect().catch(() => undefined);
    else if (status === "in" && token && shop) void homeWidgets.connect(token, API, locale, shop.id).catch(() => undefined);
  }, [status, locale, shop]);
  useEffect(() => {
    if (!homeWidgets || status !== "in") return;
    const watch = AppState.addEventListener("change", (state) => { if (state === "background") void homeWidgets?.refresh().catch(() => undefined); });
    return () => watch.remove();
  }, [status]);
}
