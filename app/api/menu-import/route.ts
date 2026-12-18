import { NextResponse } from "next/server";
import { getStaff } from "@/lib/supabase/server";
import { MENU_PROMPT, MENU_SCHEMA, toDrafts } from "@/lib/menu-import";

export const maxDuration = 60;

// Vercel caps a request body at 4.5 MB; the client shrinks photos before sending.
const MAX_BYTES = 4 * 1024 * 1024;
const TYPES = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);
const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

// ponytail: in-memory per-restaurant cooldown, resets per serverless instance. Move to the DB if abused.
const last = new Map<string, number>();

// One menu file (photo or PDF) -> dish rows for the owner's review grid. Writes nothing.
export async function POST(req: Request) {
  const staff = await getStaff();
  if (!staff || staff.role !== "owner") return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return NextResponse.json({ error: "NOT_CONFIGURED" }, { status: 503 });

  const now = Date.now();
  if (now - (last.get(staff.restaurantId) ?? 0) < 3000) return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  last.set(staff.restaurantId, now);

  const file = (await req.formData().catch(() => null))?.get("file");
  if (!(file instanceof File) || !TYPES.has(file.type)) return NextResponse.json({ error: "BAD_FILE" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "TOO_BIG" }, { status: 413 });

  const data = Buffer.from(await file.arrayBuffer()).toString("base64");
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ parts: [{ inlineData: { mimeType: file.type, data } }, { text: MENU_PROMPT }] }],
      generationConfig: { responseMimeType: "application/json", responseSchema: MENU_SCHEMA, temperature: 0 },
    }),
  }).catch(() => null);

  if (!res?.ok) {
    console.error("menu-import: gemini", res?.status, await res?.text().catch(() => ""));
    return NextResponse.json({ error: res?.status === 429 ? "RATE_LIMITED" : "READ_FAILED" }, { status: 502 });
  }
  const body = await res.json().catch(() => null);
  let rows: unknown = [];
  try {
    rows = JSON.parse(body?.candidates?.[0]?.content?.parts?.[0]?.text ?? "[]");
  } catch {
    return NextResponse.json({ error: "READ_FAILED" }, { status: 502 });
  }
  return NextResponse.json({ dishes: toDrafts(rows) });
}
