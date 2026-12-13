import { test } from "node:test";
import assert from "node:assert/strict";
import { ageLevel, cached, currencyDigits, formatAge, formatClock, formatDateTime, formatMoney, formatSince, MAX_MINOR, minorToInput, parseMinor, plural, tableLabel } from "./format.ts";

test("formatMoney en has number and AED", () => {
  const s = formatMoney(8100, "en", "AED");
  assert.match(s, /81\.00/);
  assert.match(s, /AED/);
});
test("formatMoney bare has no currency", () => assert.equal(formatMoney(8100, "en", "AED", { bare: true }), "81.00"));
test("formatMoney KWD has 3 decimals", () => assert.match(formatMoney(1250, "en", "KWD"), /1\.250/));
test("formatMoney JPY has no decimals", () => {
  const s = formatMoney(500, "en", "JPY");
  assert.match(s, /500/);
  assert.doesNotMatch(s, /\./);
});
test("currencyDigits per currency", () => {
  assert.equal(currencyDigits("USD"), 2);
  assert.equal(currencyDigits("KWD"), 3);
  assert.equal(currencyDigits("JPY"), 0);
});
test("plural en one/other with #", () => {
  const f = { one: "1 order", other: "# orders" };
  assert.equal(plural("en", 1, f), "1 order");
  assert.equal(plural("en", 2, f), "2 orders");
});
test("ageLevel thresholds", () => {
  assert.equal(ageLevel(7 * 60e3), "fresh");
  assert.equal(ageLevel(8 * 60e3), "warn");
  assert.equal(ageLevel(15 * 60e3), "late");
});
test("formatDateTime uses the venue day and a 12 h clock", () => assert.match(formatDateTime("2026-12-12T19:04:00Z", "en", "Asia/Karachi"), /^13 Dec, 12:04\sAM$/i));
test("formatAge en", () => {
  assert.equal(formatAge(30e3, "en"), "<1m");
  assert.equal(formatAge(7 * 60e3, "en"), "7m");
  assert.equal(formatAge(65 * 60e3, "en"), "1h 05m");
  assert.equal(formatAge(24 * 3600e3 - 1, "en"), "23h 59m");
  assert.equal(formatAge(24 * 3600e3, "en"), "1d 0h");
  assert.equal(formatAge((196 * 60 + 16) * 60e3, "en"), "8d 4h");
});
test("parseMinor integer-safe (2 decimals)", () => {
  assert.equal(parseMinor("12.5", 2), 1250);
  assert.equal(parseMinor("0.29", 2), 29);
  assert.equal(parseMinor("7", 2), 700);
  assert.equal(parseMinor("1.234", 2), null);
  assert.equal(parseMinor("", 2), null);
  assert.equal(parseMinor("-1", 2), null);
  assert.ok((parseMinor("100000.01", 2) ?? 0) > MAX_MINOR);
  assert.equal(parseMinor("100000", 2), MAX_MINOR);
});
test("parseMinor 3 and 0 decimals", () => {
  assert.equal(parseMinor("1.25", 3), 1250);
  assert.equal(parseMinor("1.250", 3), 1250);
  assert.equal(parseMinor("1.2501", 3), null);
  assert.equal(parseMinor("500", 0), 500);
  assert.equal(parseMinor("1.5", 0), null);
});
test("minorToInput round-trips", () => {
  assert.equal(minorToInput(1250, 2), "12.50");
  assert.equal(minorToInput(5, 2), "0.05");
  assert.equal(minorToInput(1250, 3), "1.250");
  assert.equal(minorToInput(500, 0), "500");
  assert.equal(parseMinor(minorToInput(8100, 2), 2), 8100);
});
test("tableLabel", () => {
  assert.equal(tableLabel("en", 12), "T12");
});

test("formatClock uses the venue zone, not the machine's", () => {
  assert.match(formatClock("2026-11-25T10:05:00Z", "en", "Asia/Dubai"), /2:05/);
  assert.match(formatClock("2026-11-25T10:05:00Z", "en", "UTC"), /10:05/);
  assert.equal(formatClock(null, "en", "UTC"), "");
});
test("formatSince adds the date when the day differs in the venue's zone", () => {
  const now = Date.parse("2026-12-12T21:00:00Z"); // 1 am on the 13th in Dubai
  assert.match(formatSince("2026-12-12T20:30:00Z", "en", "Asia/Dubai", now), /^12:30/);
  assert.match(formatSince("2026-12-12T19:30:00Z", "en", "Asia/Dubai", now), /^12 Dec, 11:30/);
  assert.match(formatSince("2026-12-04T12:21:00Z", "en", "UTC", now), /^4 Dec, 12:21/);
});
test("cached formatters are reused", () => assert.equal(cached("k", () => ({})), cached("k", () => ({}))));
