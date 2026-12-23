import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useAuth } from "./auth";
import { usePrefs } from "./prefs";
import { useData } from "./useData";

export type Shop = { id: string; name: string; currency: string; connected: boolean; color: string | null };
type Value = { /** "Create a listing" is open to this account. */ templates: boolean; shops: Shop[]; shop: Shop | null; setShop: (id: string) => void; loading: boolean; error: boolean; reload: () => void };
const Context = createContext<Value | null>(null);

export function ShopsProvider({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const list = useData<{ shops: Shop[]; templates?: boolean }>(status === "in" ? "/api/mobile/v1/shops" : null);
  const [picked, setPicked] = useState<string | null>(null);
  const { settings } = usePrefs(), start = settings.startShop;
  // The shop chosen to open with, or the last one used.
  useEffect(() => { void AsyncStorage.getItem("shop").then((last) => setPicked(start ?? last)); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const shops = list.data?.shops ?? [];
  const shop = shops.find((item) => item.id === picked) ?? shops[0] ?? null;
  const templates = list.data?.templates === true;
  const setShop = useCallback((id: string) => { setPicked(id); void AsyncStorage.setItem("shop", id); }, []);
  const value = useMemo(() => ({ templates, shops, shop, setShop, loading: list.loading, error: list.error !== null, reload: () => void list.refresh() }), [templates, shops, shop, setShop, list.loading, list.error, list.refresh]);
  return <Context value={value}>{children}</Context>;
}

export function useShops() {
  const value = useContext(Context);
  if (!value) throw new Error("ShopsProvider is missing");
  return value;
}
