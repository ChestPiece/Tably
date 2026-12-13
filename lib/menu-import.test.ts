import { test } from "node:test";
import assert from "node:assert/strict";
import { toDrafts } from "./menu-import.ts";

test("toDrafts cleans model output", () => {
  assert.deepEqual(toDrafts(null), []);
  assert.deepEqual(
    toDrafts([
      { category: " Burgers ", name: "Classic  Burger", price: "AED 32.50" },
      { name: "", price: "5" },
      { name: "Chai", price: "12,5 Dhs" },
      { name: "Water", price: 3 },
      { name: "Platter", price: "1,200" },
      "junk",
    ]),
    [
      { name: "Classic Burger", price: "32.50", cost: "", category: "Burgers" },
      { name: "Chai", price: "12.5", cost: "", category: "" },
      { name: "Water", price: "", cost: "", category: "" },
      { name: "Platter", price: "1200", cost: "", category: "" },
    ],
  );
  assert.equal(toDrafts([{ name: "x".repeat(200), price: "1" }])[0].name.length, 80);
});
