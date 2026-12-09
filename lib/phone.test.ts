import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizePhone } from "./phone.ts";

test("normalizePhone strips spaces, dashes and brackets", () => {
  assert.equal(normalizePhone("+971 50-123 4567"), "+971501234567");
});

test("normalizePhone turns a 00 prefix into +", () => {
  assert.equal(normalizePhone("00971 (50) 1234567"), "+971501234567");
});

test("normalizePhone rejects numbers without a country code", () => {
  assert.equal(normalizePhone("0501234567"), null);
  assert.equal(normalizePhone("+0501234567"), null);
});

test("normalizePhone rejects too short, too long and junk", () => {
  assert.equal(normalizePhone("+12"), null);
  assert.equal(normalizePhone("+1234567890123456"), null);
  assert.equal(normalizePhone("abc"), null);
  assert.equal(normalizePhone(""), null);
});

test("normalizePhone drops a trunk (0) after the country code", () => {
  assert.equal(normalizePhone("+971 (0) 50 123 4567"), "+971501234567");
  assert.equal(normalizePhone("+44 (0)20 7946 0000"), "+442079460000");
});
