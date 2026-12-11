import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_BRAND, brandTokens, contrast } from "./brand.ts";

const GROUND = "#F4F4F2";

test("contrast follows WCAG", () => {
  assert.ok(Math.abs(contrast("#000000", "#ffffff") - 21) < 0.05);
  assert.equal(contrast(GROUND, GROUND), 1);
});

test("every brand colour stays readable", () => {
  for (const x of ["#1E2A5A", "#FFF5CC", "#39FF14", "#E85D2A", "#777777", "#000000", "#FFFFFF"]) {
    const t = brandTokens(x);
    assert.ok(contrast(t["--on-brand"], t["--brand"]) >= 4.5, `${x}: text on brand`);
    assert.ok(contrast(t["--brand-text"], GROUND) >= 4.5, `${x}: brand text on ground`);
    assert.equal(t["--primary"], t["--brand"]);
    assert.equal(t["--primary-foreground"], t["--on-brand"]);
  }
});

test("fill keeps the owner's colour; white text only when it passes", () => {
  assert.equal(brandTokens("#1E2A5A")["--brand"], "#1e2a5a");
  assert.equal(brandTokens("#1E2A5A")["--on-brand"], "#FFFFFF");
  assert.equal(brandTokens("#FFF5CC")["--brand"], "#fff5cc");
  assert.equal(brandTokens("#FFF5CC")["--on-brand"], "#151515");
});

test("invalid hex falls back to ink", () => {
  const ink = brandTokens(DEFAULT_BRAND);
  for (const x of ["red", "#fff", ""]) assert.deepEqual(brandTokens(x), ink);
});
