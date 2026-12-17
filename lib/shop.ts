import { createContext, useContext } from "react";
import { demoShops } from "./demo";

type Shop = (typeof demoShops)[number];
export const ShopContext = createContext<{ shop: Shop; setShop: (id: string) => void } | null>(null);
export function useShop() {
  const value = useContext(ShopContext);
  if (!value) throw new Error("ShopContext is missing");
  return value.shop;
}
