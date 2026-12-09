/** "+971 50-123 4567" / "00971 501234567" -> "+971501234567". Needs a country code; null when it isn't a phone. */
export function normalizePhone(raw: string): string | null {
  const s = raw.replace(/\(0\)/g, "").replace(/[\s\-().]/g, "").replace(/^00/, "+");
  return /^\+[1-9]\d{7,14}$/.test(s) ? s : null;
}
