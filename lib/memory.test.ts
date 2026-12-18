import { test } from "node:test";
import assert from "node:assert/strict";
import { autoSendOk, toUsual, usualCart } from "./memory.ts";
import type { MenuItem } from "./types.ts";

const item = (id: string, over: Partial<MenuItem> = {}): MenuItem => ({
  id, restaurant_id: "r", category_id: "c", name: id, name_ar: "", description: "", description_ar: "",
  price_fils: 1000, image_url: null, available: true, badge: null, badge_ar: null, position: 0,
  tags: [], featured: false, addon_max: 0, returnable: false, item_options: [], item_addons: [], ...over,
});
const cheese = { id: "x", item_id: "a", restaurant_id: "r", name: "Cheese", name_ar: "", price_fils: 300, position: 0 };

test("usual round trip keeps add-ons and re-prices", () => {
  const menu = [item("a", { addon_max: 1, item_addons: [cheese], price_fils: 1200 })];
  const u = toUsual([{ key: "k", itemId: "a", optionId: null, addonIds: ["x"], quantity: 2, unit: 1300, via: "pairing" }]);
  assert.deepEqual(u, [{ itemId: "a", optionId: null, addonIds: ["x"], quantity: 2 }]);
  const cart = usualCart(u, menu);
  assert.equal(cart.length, 1);
  assert.equal(cart[0].unit, 1500);
  assert.equal(cart[0].quantity, 2);
  assert.equal(cart[0].via, "usual");
});

test("usual drops sold-out dishes and gone add-ons", () => {
  const menu = [item("a"), item("b", { available: false })];
  const u = [
    { itemId: "a", optionId: null, addonIds: ["gone"], quantity: 1 },
    { itemId: "b", optionId: null, addonIds: [], quantity: 1 },
    { itemId: "deleted", optionId: null, addonIds: [], quantity: 1 },
  ];
  assert.deepEqual(usualCart(u, menu), []);
});

test("empty usual gives an empty cart", () => {
  assert.deepEqual(usualCart([], [item("a")]), []);
});

test("corrupt memory reads as empty and saving still works", async () => {
  const { loadUsual, saveUsual } = await import("./memory.ts");
  const store = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  };
  for (const bad of ['"5"', "[]", '{"s":{}}', '{"s":"x"}', '{"s":[null,{"itemId":1}]}']) {
    store.set("tably-memory", bad);
    assert.deepEqual(loadUsual("s"), [], bad);
    assert.doesNotThrow(() => saveUsual("s", [{ itemId: "a", optionId: null, addonIds: [], quantity: 1 }]), bad);
    assert.equal(loadUsual("s").length, 1, bad);
  }
});

test("phone is remembered and forgetMe clears phone, name and usual", async () => {
  const { loadPhone, savePhone, forgetMe, loadUsual, saveUsual } = await import("./memory.ts");
  const store = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  };
  assert.equal(loadPhone(), "");
  savePhone("+15550000001");
  assert.equal(loadPhone(), "+15550000001");
  store.set("cb-name", "Ada");
  saveUsual("s", [{ itemId: "a", optionId: null, addonIds: [], quantity: 1 }]);
  forgetMe("s");
  assert.equal(loadPhone(), "");
  assert.equal(store.get("cb-name"), undefined);
  assert.deepEqual(loadUsual("s"), []);
});

test("visit snapshot: round trip, 12 h expiry, junk and forgetMe drop it", async () => {
  const { saveSnapshot, loadSnapshot, forgetMe } = await import("./memory.ts");
  const box = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => box.get(k) ?? null,
    setItem: (k: string, v: string) => void box.set(k, v),
    removeItem: (k: string) => void box.delete(k),
    key: (i: number) => [...box.keys()][i] ?? null,
    get length() { return box.size; },
  };
  const snap = { visitId: "v1", me: { guest_id: "g", seq: 1, display_name: "Sam" }, visit: null, orders: [], requests: [], view: "table" as const };
  saveSnapshot("tbl", snap, 1000);
  assert.deepEqual(loadSnapshot("tbl", 2000), { ...snap, savedAt: 1000 });
  assert.equal(loadSnapshot("other", 2000), null);
  assert.equal(loadSnapshot("tbl", 1000 + 12 * 3600_000 + 1), null);
  box.set("tably-visit-tbl", "{not json");
  assert.equal(loadSnapshot("tbl", 2000), null);
  box.set("tably-visit-tbl", JSON.stringify({ visitId: 5 }));
  assert.equal(loadSnapshot("tbl", 2000), null);
  saveSnapshot("tbl", snap, 1000);
  forgetMe("venue");
  assert.equal(loadSnapshot("tbl", 2000), null);
  saveSnapshot("tbl", snap, 1000);
  saveSnapshot("tbl", null);
  assert.equal(box.has("tably-visit-tbl"), false);
});

test("an unsent order sends itself only in its own visit and while fresh", () => {
  const p = { visit: "v1", at: 1_000 };
  assert.equal(autoSendOk(p, "v1", 2_000), true);
  assert.equal(autoSendOk(p, "v2", 2_000), false);
  assert.equal(autoSendOk(p, "v1", 1_000 + 31 * 60_000), false);
  assert.equal(autoSendOk({}, null, 2_000), false); // saved by the old app
});
