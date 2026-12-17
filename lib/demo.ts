// Clearly fictional data, for the first APK. The real shops, orders and sheets come from the mobile API (/api/mobile/v1).
export const demoShops = [
  { id: "demo-1", name: "Demo Shop One", currency: "EUR", connected: true },
  { id: "demo-2", name: "Demo Shop Two", currency: "USD", connected: false },
];
export const demoToday: Record<string, { sales: number; orders: number; toShip: number; trackingReady: number }> = {
  "demo-1": { sales: 128.4, orders: 5, toShip: 3, trackingReady: 2 },
  "demo-2": { sales: 0, orders: 0, toShip: 0, trackingReady: 0 },
};
export const demoAlerts = [
  { id: "a1", kind: "sale", title: "New sale", amount: 32.9, at: "09:12" },
  { id: "a2", kind: "tracking", count: 3, at: "08:40" },
];
