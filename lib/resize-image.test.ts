import assert from "node:assert/strict";
import { test } from "node:test";
import { fitWithin } from "./resize-image.ts";

test("a large photo shrinks to the longest side and keeps its shape", () => {
  assert.deepEqual(fitWithin(4000, 3000, 1600), [1600, 1200]);
  assert.deepEqual(fitWithin(3000, 4000, 1600), [1200, 1600]);
});

test("a small photo is left alone, a thin one keeps at least one pixel", () => {
  assert.equal(fitWithin(800, 600, 1600), null);
  assert.deepEqual(fitWithin(10000, 1, 1600), [1600, 1]);
});
