// Theme (system, light, dark) and language, remembered on the phone. The language source is English; the other texts live in lib/i18n.ts.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getLocales } from "expo-localization";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useColorScheme } from "react-native";
import { setLanguage } from "./api";
import { translate, type Locale, locales } from "./i18n";

export type Mode = "system" | "light" | "dark";

// The brand: electric blue, sky, night blue and warm paper (starscale-art-direction).
export const palettes = {
  light: { bg: "#F3F1EB", card: "#FBFAF6", ink: "#111318", muted: "#555A66", rule: "#CFCABD", blue: "#2047FD", sky: "#71B9FF", ok: "#15803D", warn: "#B45309", danger: "#B3261E", onBlue: "#FFFFFF" },
  dark: { bg: "#0C0E13", card: "#14171E", ink: "#F3F1EB", muted: "#A4A9B6", rule: "#262B38", blue: "#3A5CFF", sky: "#71B9FF", ok: "#34D399", warn: "#FBBF24", danger: "#FF8A80", onBlue: "#FFFFFF" },
};
export type Palette = typeof palettes.light;

type Prefs = { mode: Mode; setMode: (mode: Mode) => void; locale: Locale; setLocale: (locale: Locale) => void; colors: Palette; dark: boolean; t: (text: string, params?: Record<string, string | number>) => string };
const Context = createContext<Prefs | null>(null);

export function PrefsProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [mode, setModeState] = useState<Mode>("system");
  const [locale, setLocaleState] = useState<Locale>(() => {
    const tag = getLocales()[0]?.languageCode ?? "en";
    return (locales.includes(tag as Locale) ? tag : "en") as Locale;
  });
  useEffect(() => {
    void AsyncStorage.multiGet(["mode", "locale"]).then(([m, l]) => {
      if (m?.[1] === "light" || m?.[1] === "dark" || m?.[1] === "system") setModeState(m[1]);
      if (l?.[1] && locales.includes(l[1] as Locale)) setLocaleState(l[1] as Locale);
    });
  }, []);
  setLanguage(locale);
  const value = useMemo<Prefs>(() => {
    const dark = mode === "system" ? system === "dark" : mode === "dark";
    return {
      mode, locale, dark, colors: dark ? palettes.dark : palettes.light,
      setMode: (next) => { setModeState(next); void AsyncStorage.setItem("mode", next); },
      setLocale: (next) => { setLocaleState(next); void AsyncStorage.setItem("locale", next); },
      t: (text, params) => translate(locale, text, params),
    };
  }, [mode, locale, system]);
  return <Context value={value}>{children}</Context>;
}

export function usePrefs() {
  const value = useContext(Context);
  if (!value) throw new Error("PrefsProvider is missing");
  return value;
}

/** Inter Bold carries the structure, Instrument Serif Italic the editorial accent (starscale-art-direction). */
export const font = { bold: "Inter_700Bold", medium: "Inter_500Medium", regular: "Inter_400Regular", serif: "InstrumentSerif_400Regular_Italic" } as const;
