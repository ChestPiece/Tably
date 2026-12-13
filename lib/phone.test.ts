import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizePhone, showsPrefix } from "./phone.ts";

test("normalizePhone strips spaces, dashes and brackets", () => {
  assert.equal(normalizePhone("+971 50-123 4567"), "+971501234567");
});

test("normalizePhone turns a 00 prefix into +", () => {
  assert.equal(normalizePhone("00971 (50) 1234567"), "+971501234567");
});

test("normalizePhone rejects a local number of another country", () => {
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

test("every way to write a Pakistani mobile becomes the same number", () => {
  for (const raw of ["0300 1234567", "3001234567", "923001234567", "00923001234567", "+92 300 1234567", "+92 0300 1234567"]) {
    assert.equal(normalizePhone(raw), "+923001234567", raw);
  }
});

test("a Pakistani number must be a mobile with nine digits after the 3", () => {
  for (const raw of ["021 34567890", "+92 21 34567890", "0300 123456", "0300 12345678", "+92300123456"]) {
    assert.equal(normalizePhone(raw), null, raw);
  }
});

test("numbers from other countries still work with + or 00", () => {
  assert.equal(normalizePhone("+44 7911 123456"), "+447911123456");
  assert.equal(normalizePhone("0044 7911 123456"), "+447911123456");
});

test("the +92 prefix hides once the guest types their own code", () => {
  for (const raw of ["", "0", "0300 1234567", "3001234567"]) assert.equal(showsPrefix(raw), true, raw);
  for (const raw of ["+", "+44 79", " +44", "00", "0044 79", "923001234567"]) assert.equal(showsPrefix(raw), false, raw);
});
