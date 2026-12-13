/** The country a number belongs to when the guest types no code. Change it here for another market. */
export const PHONE_COUNTRY = { code: "92", mobile: /^\+923\d{9}$/, example: "300 1234567" };

/** True while the typed number still needs the country prefix shown in front of it. */
export const showsPrefix = (raw: string) => !new RegExp(`^(\\+|00|${PHONE_COUNTRY.code})`).test(raw.trim());

/**
 * "0300 1234567" -> "+923001234567"; "+44 7911 123456" -> "+447911123456". Null when it isn't a phone.
 * A number from PHONE_COUNTRY must be a mobile, because rewards go out on WhatsApp.
 */
export function normalizePhone(raw: string): string | null {
  const { code, mobile } = PHONE_COUNTRY;
  let s = raw.replace(/\(0\)/g, "").replace(/[\s\-().]/g, "").replace(/^00/, "+");
  if (!s.startsWith("+")) s = s.startsWith(code) ? `+${s}` : `+${code}${s}`;
  if (s.startsWith(`+${code}`)) {
    s = s.replace(`+${code}0`, `+${code}`); // the local 0 after the code
    return mobile.test(s) ? s : null;
  }
  return /^\+[1-9]\d{7,14}$/.test(s) ? s : null;
}
