import type { DishDraft } from "./parse-dishes.ts";

/** Prompt for a vision model reading a menu photo or PDF. Shared by the server route. */
export const MENU_PROMPT = `Read every dish on this restaurant menu.
Return each dish once with its category (the section heading it sits under), its name exactly as written, and its price as a plain number with no currency.
If a dish has several sizes, use the smallest price. Skip drinks lists only if they have no prices. Do not invent dishes.`;

/** JSON schema the model must answer with (Gemini responseSchema). */
export const MENU_SCHEMA = {
  type: "ARRAY",
  items: {
    type: "OBJECT",
    properties: { category: { type: "STRING" }, name: { type: "STRING" }, price: { type: "STRING" } },
    required: ["name", "price"],
  },
};

const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/**
 * Model output -> review-grid rows. Untrusted: drops anything that is not a named row,
 * cuts names to the DB limits and keeps only digits and one separator in the price.
 */
export function toDrafts(raw: unknown): DishDraft[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((r) => {
    const name = text(r?.name, 80);
    if (!name) return [];
    // "1,200" -> "1200" (thousands); "12,5" -> "12.5" (decimal comma).
    const num = text(r?.price, 20).match(/\d[\d.,]*/)?.[0].replace(/[.,]$/, "") ?? "";
    const price = num.replace(/,(?=\d{3}(?:\D|$))/g, "").replace(",", ".");
    return [{ name, price, cost: "", category: text(r?.category, 60) }];
  });
}
