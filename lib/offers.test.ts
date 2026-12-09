import { test } from "node:test";
import assert from "node:assert/strict";
import { offerLabel, offerMessage, thankMessage, waLink } from "./offers.ts";

const money = (f: number) => "AED " + f / 100;

test("offerLabel names each kind", () => {
  assert.equal(offerLabel({ kind: "percent", percent: 15 }, money, "en"), "15% off");
  assert.equal(offerLabel({ kind: "fixed", amount_fils: 5000 }, money, "en"), "AED 50 off");
  assert.equal(offerLabel({ kind: "min_spend", amount_fils: 5000, min_spend_fils: 20000 }, money, "en"), "AED 50 off a bill over AED 200");
  assert.equal(offerLabel({ kind: "free_item", label: "Free dessert" }, money, "en"), "Free dessert");
  assert.match(offerLabel({ kind: "percent", percent: 15 }, money, "ar"), /15%/);
});

test("offerMessage greets by name, signs with the venue, adds the note", () => {
  const m = offerMessage({ lang: "en", guestName: "Sara", venue: "ChestBest", label: "15% off", expires: "9 Jan", note: "Sorry about the wait." });
  assert.equal(
    m,
    "Hi Sara, thank you for visiting ChestBest. Next time you're here, enjoy 15% off on us (until 9 Jan). Just show this message or tell your waiter. Sorry about the wait.\n— ChestBest",
  );
});

test("offerMessage without a name or note", () => {
  const m = offerMessage({ lang: "en", guestName: null, venue: "ChestBest", label: "Free dessert", expires: "9 Jan" });
  assert.ok(m.startsWith("Hi, thank you for visiting ChestBest."));
  assert.ok(m.endsWith("tell your waiter.\n— ChestBest"));
});

test("waLink keeps only phone digits and encodes the text", () => {
  assert.equal(waLink("+971 50 000 0001", "a b&c"), "https://wa.me/971500000001?text=a%20b%26c");
});

test("waLink round-trips Arabic text", () => {
  const text = offerMessage({ lang: "ar", guestName: "سارة", venue: "مطعم", label: "خصم 15%", expires: "9 يناير" });
  const url = new URL(waLink("+15550000001", text));
  assert.equal(url.searchParams.get("text"), text);
});

test("thankMessage greets, thanks and signs with the venue", () => {
  assert.equal(
    thankMessage({ lang: "en", guestName: "Sara", venue: "ChestBest" }),
    "Hi Sara, thank you for visiting ChestBest and for your feedback. We hope to see you again soon.\n— ChestBest",
  );
  assert.ok(thankMessage({ lang: "ar", guestName: null, venue: "ChestBest" }).endsWith("\n— ChestBest"));
});
