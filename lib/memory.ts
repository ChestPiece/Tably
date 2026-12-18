// Device memory (spec 2026-11-27, Phase 3): the guest's last order, kept only on this phone.
import { lineKey, reconcileCart, type CartLine } from "./menu.ts";
import type { MenuItem, Order, ServiceRequest, Visit } from "./types.ts";

export type Usual = { itemId: string; optionId: string | null; addonIds: string[]; quantity: number }[];

export const toUsual = (lines: CartLine[]): Usual =>
  lines.map((l) => ({ itemId: l.itemId, optionId: l.optionId, addonIds: l.addonIds ?? [], quantity: l.quantity }));

/** Today's cart for the usual: unavailable dishes and stale choices drop out, prices come from the menu. */
export const usualCart = (u: Usual, menu: MenuItem[]): CartLine[] =>
  reconcileCart(u.map((l) => ({ ...l, key: lineKey(l.itemId, l.optionId, l.addonIds), unit: 0, via: "usual" as const })), menu);

// localStorage "tably-memory" = { [restaurantSlug]: Usual }. Browser only; storage errors mean "no memory".
const KEY = "tably-memory";
const readAll = (): Record<string, Usual> => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
};
// Anything hand-edited or from an older build is dropped line by line, never thrown in the render path.
export const loadUsual = (slug: string): Usual => {
  const u: unknown = readAll()[slug];
  return Array.isArray(u)
    ? u.filter((l) => l && typeof l.itemId === "string" && Number.isInteger(l.quantity) && l.quantity > 0)
        .map((l) => ({ itemId: l.itemId, optionId: typeof l.optionId === "string" ? l.optionId : null, addonIds: Array.isArray(l.addonIds) ? l.addonIds.filter((x: unknown) => typeof x === "string") : [], quantity: l.quantity }))
    : [];
};
export function saveUsual(slug: string, u: Usual | null) {
  const all = readAll();
  if (u?.length) all[slug] = u;
  else delete all[slug];
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {}
}

// The guest's phone from the last visit, so a regular doesn't retype it.
export function loadPhone(): string {
  try {
    return localStorage.getItem("cb-phone") ?? "";
  } catch {
    return "";
  }
}
export function savePhone(p: string) {
  try {
    localStorage.setItem("cb-phone", p);
  } catch {}
}
/** "Forget me": name, phone and this venue's usual leave this device. */
export function forgetMe(slug: string) {
  try {
    localStorage.removeItem("cb-name");
    localStorage.removeItem("cb-phone");
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k?.startsWith(SNAP)) localStorage.removeItem(k);
    }
  } catch {}
  saveUsual(slug, null);
}

// The guest's last screen per table (localStorage "tably-visit-<tableSlug>"), so a refresh or a
// rescan paints the tracker at once on a slow network; the server check then runs behind it.
export type Snapshot = {
  visitId: string;
  me: { guest_id: string; seq: number; display_name: string | null } | null;
  visit: Visit | null;
  orders: Order[];
  requests: ServiceRequest[];
  view: "menu" | "table";
  savedAt: number;
};
/** May an unsent order send itself? Only inside its own visit, and only while the guest still expects it. */
export function autoSendOk(p: { visit?: string | null; at?: number }, visitId: string | null, now = Date.now()) {
  return !!p.visit && p.visit === visitId && now - (p.at ?? 0) < 30 * 60_000;
}

const SNAP = "tably-visit-";
const SNAP_MAX_AGE = 12 * 3600_000; // a meal, with room; older is another visit
export function saveSnapshot(tableSlug: string, s: Omit<Snapshot, "savedAt"> | null, now = Date.now()) {
  try {
    if (s) localStorage.setItem(SNAP + tableSlug, JSON.stringify({ ...s, savedAt: now }));
    else localStorage.removeItem(SNAP + tableSlug);
  } catch {}
}
export function loadSnapshot(tableSlug: string, now = Date.now()): Snapshot | null {
  try {
    const s = JSON.parse(localStorage.getItem(SNAP + tableSlug) ?? "null");
    const ok = s && typeof s.visitId === "string" && Array.isArray(s.orders) && Array.isArray(s.requests) && now - s.savedAt < SNAP_MAX_AGE;
    return ok ? (s as Snapshot) : null;
  } catch {
    return null;
  }
}
