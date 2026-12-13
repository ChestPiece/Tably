import assert from "node:assert/strict";
import { test } from "node:test";
import { guessCurrency } from "./currency-guess.ts";

test("the time zone wins over the browser language", () => {
  assert.equal(guessCurrency("Asia/Karachi", "en-US"), "PKR");
  assert.equal(guessCurrency("Europe/Berlin", "en-GB"), "EUR");
});

test("an unknown time zone falls back to the language's region, then USD", () => {
  assert.equal(guessCurrency("America/New_York", "en-CA"), "CAD");
  assert.equal(guessCurrency("UTC", "ur"), "PKR");
  assert.equal(guessCurrency("UTC", "en-ZZ"), "USD");
});
