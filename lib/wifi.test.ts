import { test } from "node:test";
import assert from "node:assert/strict";
import { wifiQr } from "./wifi.ts";

test("wifiQr builds and escapes", () => {
  assert.equal(wifiQr("Cafe", "secret1"), "WIFI:T:WPA;S:Cafe;P:secret1;;");
  assert.equal(wifiQr('a;b,c:d"e\\', "p;1"), 'WIFI:T:WPA;S:a\\;b\\,c\\:d\\"e\\\\;P:p\\;1;;');
  assert.equal(wifiQr("Open", "ignored", "nopass"), "WIFI:T:nopass;S:Open;;");
});
