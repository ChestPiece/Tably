// Venue brand: turns the owner's colour into CSS custom properties for guest pages and QR cards.
// Fills use the colour as set. Text on it is white when that passes 4.5:1, else ink.
// Where the colour itself is text on the light ground, --brand-text is a darkened copy that passes 4.5:1.

export const DEFAULT_BRAND = "#151515";
const WHITE = "#FFFFFF";
const INK = "#151515";
const GROUND = "#F4F4F2";

type Rgb = [number, number, number];
const HEX = /^#[0-9a-fA-F]{6}$/;

const toRgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Rgb;
const toHex = (rgb: Rgb) => "#" + rgb.map((c) => Math.round(Math.min(1, Math.max(0, c)) * 255).toString(16).padStart(2, "0")).join("");
const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const gam = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.max(0, c) ** (1 / 2.4) - 0.055);

const luminance = (hex: string) => {
  const [r, g, b] = toRgb(hex).map(lin);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** WCAG contrast ratio of two #rrggbb colours. */
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

// OKLab (Björn Ottosson). Changing only L keeps hue and chroma.
function toLab(hex: string): Rgb {
  const [r, g, b] = toRgb(hex).map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
function fromLab([L, a, b]: Rgb): string {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return toHex([
    gam(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    gam(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    gam(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ]);
}

// 0.01 steps toward black (or white with step > 0); the end of the scale passes every check here, so this ends.
const darken = (hex: string, ok: (h: string) => boolean, step = -0.01) => {
  const [L0, a, b] = toLab(hex);
  let out = hex.toLowerCase();
  for (let L = L0; !ok(out) && L >= -0.01 && L <= 1.01; L += step) out = fromLab([Math.min(1, Math.max(0, L)), a, b]);
  return out;
};

/** `ground` = the page colour the brand sits on (a theme's background); words in the brand colour pass 4.5:1 on it. */
export function brandTokens(hex: string, ground = GROUND): Record<`--${string}`, string> {
  if (!HEX.test(hex)) hex = DEFAULT_BRAND;
  // Rare mid tones fail with both white and ink: darken the fill just enough for white text.
  const brand = darken(hex, (h) => Math.max(contrast(WHITE, h), contrast(INK, h)) >= 4.5);
  const onBrand = contrast(WHITE, brand) >= 4.5 ? WHITE : INK;
  const darkGround = luminance(ground) < 0.2;
  const text = darken(brand, (h) => contrast(h, ground) >= 4.5, darkGround ? 0.01 : -0.01);
  const [L, a, b] = toLab(brand);
  const dir = onBrand === WHITE ? 1 : -1;
  return {
    "--brand": brand,
    "--primary": brand,
    "--on-brand": onBrand,
    "--primary-foreground": onBrand,
    "--brand-text": text,
    "--ring": text,
    "--brand-field": fromLab([L + dir * 0.06, a * 0.9, b * 0.9]),
    "--brand-rule": fromLab([L + dir * 0.18, a * 0.8, b * 0.8]),
  };
}
