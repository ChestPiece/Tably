import { test } from "node:test";
import assert from "node:assert/strict";
import { applyChange, latestPerKind, sortRequests, worsened } from "./live.ts";

type R = { id: string; status: string; lines?: number[] };
const base: R[] = [{ id: "a", status: "received", lines: [1] }, { id: "b", status: "ready" }];

test("insert appends", () => assert.deepEqual(applyChange(base, { eventType: "INSERT", new: { id: "c", status: "received" }, old: {} }).map((r) => r.id), ["a", "b", "c"]));
test("update merges and keeps nested fields", () => {
  const out = applyChange(base, { eventType: "UPDATE", new: { id: "a", status: "preparing" }, old: {} });
  assert.deepEqual(out[0], { id: "a", status: "preparing", lines: [1] });
  assert.equal(out[1], base[1]);
});
test("update of an unknown row adds it", () => assert.equal(applyChange(base, { eventType: "UPDATE", new: { id: "z", status: "x" }, old: {} }).length, 3));
test("delete removes by old id", () => assert.deepEqual(applyChange(base, { eventType: "DELETE", new: {}, old: { id: "a" } }).map((r) => r.id), ["b"]));
test("keep=false removes", () => {
  const out = applyChange(base, { eventType: "UPDATE", new: { id: "b", status: "served" }, old: {} }, (r) => r.status !== "served");
  assert.deepEqual(out.map((r) => r.id), ["a"]);
});
test("keep=false on unknown row is a no-op", () => {
  const out = applyChange(base, { eventType: "INSERT", new: { id: "q", status: "served" }, old: {} }, (r) => r.status !== "served");
  assert.equal(out, base);
});
test("missing id is a no-op", () => assert.equal(applyChange(base, { eventType: "DELETE", new: {}, old: {} }), base));

test("sortRequests puts unhappy guests first, then oldest first", () => {
  const r = (id: string, kind: string, created_at: string) => ({ id, kind, created_at }) as never;
  const out = sortRequests([r("w", "waiter", "2026-12-09T10:00:00Z"), r("u", "unhappy", "2026-12-09T10:05:00Z"), r("b", "bill", "2026-12-09T09:59:00Z")]);
  assert.deepEqual(out.map((x: { id: string }) => x.id), ["u", "b", "w"]);
});

test("worsened flags an unhappy alert whose rating dropped", () => {
  const u = (rating: number) => ({ kind: "unhappy", rating }) as never;
  assert.equal(worsened(u(2), u(1)), true);
  assert.equal(worsened(u(1), u(1)), false);
  assert.equal(worsened(u(1), u(2)), false);
  assert.equal(worsened(undefined, u(1)), false);
  assert.equal(worsened({ kind: "waiter", rating: null } as never, { kind: "waiter", rating: null } as never), false);
});

test("latestPerKind keeps one waiter and one bill card, never an unhappy alert", () => {
  const r = [
    { id: "w1", kind: "waiter", created_at: "2026-12-12T10:00:00Z" },
    { id: "w3", kind: "waiter", created_at: "2026-12-12T10:02:00Z" },
    { id: "w2", kind: "waiter", created_at: "2026-12-12T10:01:00Z" },
    { id: "b1", kind: "bill", created_at: "2026-12-12T10:00:30Z" },
    { id: "u1", kind: "unhappy", created_at: "2026-12-12T10:05:00Z" },
  ];
  assert.deepEqual(latestPerKind(r).map((x) => x.id), ["w3", "b1"]);
  assert.deepEqual(latestPerKind([]), []);
});
