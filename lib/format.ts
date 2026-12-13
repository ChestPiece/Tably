import type { Lang } from "./types.ts";

const locale = (_lang: Lang) => "en";

// Building an Intl formatter is far slower than using one; boards format hundreds of values per tick.
const formatters = new Map<string, unknown>();
export function cached<T>(key: string, make: () => T): T {
  let f = formatters.get(key) as T | undefined;
  if (f === undefined) formatters.set(key, (f = make()));
  return f;
}
const numberFormat = (loc: string, o: Intl.NumberFormatOptions = {}) => cached(`n|${loc}|${JSON.stringify(o)}`, () => new Intl.NumberFormat(loc, o));

/** Decimal places of a currency's minor unit: USD 2, KWD 3, JPY 0. */
export const currencyDigits = (currency: string) =>
  numberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;

/** "3:05 pm" in the venue's zone. */
export const formatClock = (iso: string | null, lang: Lang, tz: string) =>
  iso
    ? cached(`c|${lang}|${tz}`, () => new Intl.DateTimeFormat("en-AE", { hour: "numeric", minute: "2-digit", timeZone: tz })).format(new Date(iso))
    : "";

const dayFormat = (tz: string) => cached(`d|${tz}`, () => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: tz }));

/** "4 Dec, 5:21 PM" in the venue's zone. */
export const formatDateTime = (iso: string, lang: Lang, tz: string) => `${dayFormat(tz).format(new Date(iso))}, ${formatClock(iso, lang, tz)}`;

/** Clock for today, formatDateTime for another day. */
export const formatSince = (iso: string, lang: Lang, tz: string, now = Date.now()) =>
  dayFormat(tz).format(new Date(iso)) === dayFormat(tz).format(now) ? formatClock(iso, lang, tz) : formatDateTime(iso, lang, tz);

/** Integer minor units -> "AED 81.00" (bare -> number only). */
export const formatMoney = (minor: number, lang: Lang, currency: string, opts: { bare?: boolean } = {}) => {
  const digits = currencyDigits(currency);
  return numberFormat(locale(lang), {
    style: opts.bare ? "decimal" : "currency",
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(minor / 10 ** digits);
};

/** Pick a plural form; "#" in the form is replaced by the number formatted for lang. */
export const plural = (lang: Lang, n: number, forms: Partial<Record<Intl.LDMLPluralRule, string>> & { other: string }) =>
  (forms[cached(`p|${lang}`, () => new Intl.PluralRules(locale(lang))).select(n)] ?? forms.other).replace("#", numberFormat(locale(lang)).format(n));

export const ageLevel = (ms: number): "fresh" | "warn" | "late" => (ms >= 15 * 60e3 ? "late" : ms >= 8 * 60e3 ? "warn" : "fresh");

export function formatAge(ms: number, lang: Lang) {
  const nf = numberFormat(locale(lang));
  const mins = Math.floor(ms / 60e3);
  const m = (n: number) => nf.format(n) + "m";
  if (mins < 1) return "<1m";
  if (mins < 60) return m(mins);
  const hours = Math.floor(mins / 60);
  if (hours >= 24) return `${nf.format(Math.floor(hours / 24))}d ${hours % 24}h`;
  const mm = numberFormat(locale(lang), { minimumIntegerDigits: 2 }).format(mins % 60);
  return `${nf.format(hours)}h ${mm}m`;
}

const latinDigits = (s: string) => s.replace(",", ".");

/** Largest price the editor accepts, in minor units (matches the DB check). */
export const MAX_MINOR = 10_000_000;

/** "12.5" -> integer minor units for a currency with `digits` decimals; null when not a valid price. */
export const parseMinor = (input: string, digits: number) => {
  const m = /^(\d+)(?:\.(\d+))?$/.exec(latinDigits(input.trim()));
  if (!m || (m[2] ?? "").length > digits) return null;
  return Number(m[1]) * 10 ** digits + Number((m[2] ?? "").padEnd(digits, "0") || 0);
};

/** Integer minor units -> "12.50" / "1.250" / "500" for a price input (Latin digits, integer math). */
export const minorToInput = (minor: number, digits: number) =>
  digits === 0 ? String(minor) : `${Math.floor(minor / 10 ** digits)}.${String(minor % 10 ** digits).padStart(digits, "0")}`;

/** "T12". */
export const tableLabel = (_lang: Lang, n: number) => "T" + n;
