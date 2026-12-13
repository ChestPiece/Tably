const REGION_CURRENCY: Record<string, string> = {
  AE: "AED", SA: "SAR", KW: "KWD", QA: "QAR", BH: "BHD", OM: "OMR", EG: "EGP", JO: "JOD", LB: "LBP", MA: "MAD",
  PK: "PKR", IN: "INR", BD: "BDT", TR: "TRY", GB: "GBP", US: "USD", CA: "CAD", AU: "AUD", NZ: "NZD", JP: "JPY",
  SG: "SGD", MY: "MYR", ZA: "ZAR", NG: "NGN", KE: "KES", CH: "CHF", SE: "SEK", NO: "NOK", DK: "DKK", PL: "PLN",
  DE: "EUR", FR: "EUR", ES: "EUR", IT: "EUR", NL: "EUR", BE: "EUR", IE: "EUR", PT: "EUR", AT: "EUR", FI: "EUR", GR: "EUR",
};
// Countries with one main zone. Others (US, Canada, Australia) are guessed from the language.
const ZONE_REGION: Record<string, string> = {
  "Asia/Karachi": "PK", "Asia/Dubai": "AE", "Asia/Riyadh": "SA", "Asia/Kuwait": "KW", "Asia/Qatar": "QA", "Asia/Bahrain": "BH",
  "Asia/Muscat": "OM", "Africa/Cairo": "EG", "Asia/Amman": "JO", "Asia/Beirut": "LB", "Africa/Casablanca": "MA",
  "Asia/Kolkata": "IN", "Asia/Calcutta": "IN", "Asia/Dhaka": "BD", "Europe/Istanbul": "TR", "Europe/London": "GB",
  "Pacific/Auckland": "NZ", "Asia/Tokyo": "JP", "Asia/Singapore": "SG", "Asia/Kuala_Lumpur": "MY", "Africa/Johannesburg": "ZA",
  "Africa/Lagos": "NG", "Africa/Nairobi": "KE", "Europe/Zurich": "CH", "Europe/Stockholm": "SE", "Europe/Oslo": "NO",
  "Europe/Copenhagen": "DK", "Europe/Warsaw": "PL", "Europe/Berlin": "DE", "Europe/Paris": "FR", "Europe/Madrid": "ES",
  "Europe/Rome": "IT", "Europe/Amsterdam": "NL", "Europe/Brussels": "BE", "Europe/Dublin": "IE", "Europe/Lisbon": "PT",
  "Europe/Vienna": "AT", "Europe/Helsinki": "FI", "Europe/Athens": "GR",
};

/** Best guess for a new restaurant; the owner can change it. Many phones in Karachi or Dubai run in US English, so the clock comes first. */
export function guessCurrency(timeZone: string, language: string): string {
  const region = ZONE_REGION[timeZone] ?? new Intl.Locale(language).maximize().region ?? "";
  return REGION_CURRENCY[region] ?? "USD";
}
