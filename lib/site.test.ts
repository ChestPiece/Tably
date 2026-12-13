import { test } from "node:test";
import assert from "node:assert/strict";
import { siteUrl } from "./site.ts";

test("siteUrl strips trailing slashes and falls back", () => {
  process.env.NEXT_PUBLIC_SITE_URL = "https://a.example//";
  assert.equal(siteUrl(), "https://a.example");
  process.env.NEXT_PUBLIC_SITE_URL = "";
  assert.equal(siteUrl("http://h:3000/"), "http://h:3000");
});
