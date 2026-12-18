import { test } from "node:test";
import assert from "node:assert/strict";
import { contrast } from "./brand.ts";
import { THEMES, THEME_IDS, dashTokens, themeTokens } from "./themes.ts";

test("every theme is readable", () => {
  for (const id of THEME_IDS) {
    const t = THEMES[id];
    for (const bg of [t.ground, t.card]) {
      assert.ok(contrast(t.ink, bg) >= 7, `${id}: ink`);
      assert.ok(contrast(t.text2, bg) >= 4.5, `${id}: text-2`);
      assert.ok(contrast(t.muted, bg) >= 4.5, `${id}: muted`);
      assert.ok(contrast(t.danger, bg) >= 4.5, `${id}: danger`);
    }
  }
});

test("any accent on any theme stays readable", () => {
  for (const id of THEME_IDS)
    for (const x of ["#151515", "#D43A2F", "#FFF5CC", "#1E2A5A", "#39FF14", "#777777"]) {
      const v = themeTokens(id, x);
      assert.ok(contrast(v["--on-brand"], v["--brand"]) >= 4.5, `${id} ${x}: on brand`);
      assert.ok(contrast(v["--brand-text"], v["--background"]) >= 4.5, `${id} ${x}: brand text`);
    }
});

test("unknown theme falls back to classic", () => {
  assert.equal(themeTokens("nope", "#151515")["--background"], THEMES.classic.ground);
});

test("dashboard keeps the theme readable in light and dark", () => {
  for (const id of THEME_IDS)
    for (const dark of [false, true])
      for (const x of ["#151515", "#D43A2F", "#FFF5CC"]) {
        const v = dashTokens(id, x, dark);
        const ground = v["--background"] ?? "#151515";
        assert.ok(contrast(v["--on-brand"], v["--brand"]) >= 4.5, `${id} ${dark} ${x}: on brand`);
        assert.ok(contrast(v["--brand-text"], ground) >= 4.5, `${id} ${dark} ${x}: brand text`);
      }
});

test("dark themes bring status colours that show on their cards", () => {
  for (const id of THEME_IDS.filter((i) => THEMES[i].dark)) {
    const v = themeTokens(id, "#151515");
    for (const k of ["--status-new", "--status-ready"] as const) assert.ok(contrast(v[k], THEMES[id].card) >= 4.5, `${id}: ${k}`);
    for (const k of ["--ochre-text", "--order-text"] as const) assert.ok(contrast(v[k], THEMES[id].card) >= 4.5, `${id}: ${k}`);
  }
});
