// Guest themes: a few designed looks an owner picks from, so each venue feels like itself.
// A theme sets the page (ground, surfaces, ink, lines, display font); the owner's accent colour sits on top (lib/brand.ts).
// Presets only, never free colours: every pair here is checked for contrast in themes.test.ts.
import { DEFAULT_BRAND, brandTokens } from "./brand.ts";

export type ThemeId = "classic" | "bistro" | "fresh" | "street" | "grill" | "noir";

type Theme = {
  label: string;
  dark: boolean;
  serif: boolean;
  ground: string;
  card: string;
  soft: string;
  ink: string;
  muted: string;
  text2: string;
  rule: string;
  input: string;
  danger: string;
  dangerBg: string;
};

export const THEMES: Record<ThemeId, Theme> = {
  classic: { label: "Classic", dark: false, serif: false, ground: "#F4F4F2", card: "#FDFDFC", soft: "#EAE9E4", ink: "#151515", muted: "#6A6A64", text2: "#45453F", rule: "#E2E1DC", input: "#8A8A84", danger: "#B42318", dangerBg: "#FBE7E1" },
  bistro: { label: "Bistro", dark: false, serif: true, ground: "#F3EDE3", card: "#FBF7F0", soft: "#E9E0D2", ink: "#2A2118", muted: "#6B5E4F", text2: "#4A3F33", rule: "#DED3C2", input: "#8F8270", danger: "#A8261A", dangerBg: "#F6E1D6" },
  fresh: { label: "Fresh", dark: false, serif: false, ground: "#EFF3EC", card: "#FAFCF8", soft: "#E1E9DB", ink: "#16201A", muted: "#5A665C", text2: "#3B483E", rule: "#D5DECF", input: "#83907F", danger: "#B42318", dangerBg: "#F8E3DC" },
  street: { label: "Street", dark: false, serif: false, ground: "#F6F1E4", card: "#FFFDF7", soft: "#ECE4D0", ink: "#111111", muted: "#5E584B", text2: "#36322A", rule: "#DCD3BD", input: "#8A826E", danger: "#B42318", dangerBg: "#F9E2D8" },
  grill: { label: "Night grill", dark: true, serif: false, ground: "#141210", card: "#1F1C19", soft: "#2B2723", ink: "#F3EEE7", muted: "#A69E93", text2: "#D2CAC0", rule: "#36312C", input: "#756E65", danger: "#FF8A70", dangerBg: "#3A1F18" },
  noir: { label: "Fine dining", dark: true, serif: true, ground: "#0F0F11", card: "#19191C", soft: "#25252A", ink: "#EEECE6", muted: "#9E9C96", text2: "#CBC8C0", rule: "#2D2D32", input: "#6A696F", danger: "#FF8A70", dangerBg: "#3A1F18" },
};

export const THEME_IDS = Object.keys(THEMES) as ThemeId[];

export const themeOf = (id: string | null | undefined): Theme => THEMES[(id as ThemeId) in THEMES ? (id as ThemeId) : "classic"];

// A green night palette, only the dark twin of Fresh in the dashboard.
const FRESH_NIGHT: Theme = { label: "Fresh", dark: true, serif: false, ground: "#101412", card: "#1A1F1C", soft: "#252B27", ink: "#ECF1EC", muted: "#9AA59C", text2: "#C8D1C9", rule: "#2E3530", input: "#6B756D", danger: "#FF8A70", dangerBg: "#3A1F18" };

// Staff and owners switch light/dark; each theme names its look in the other mode. null = Tably's own dark.
const TWINS: Record<ThemeId, Theme | null> = {
  classic: null,
  bistro: THEMES.grill,
  fresh: FRESH_NIGHT,
  street: THEMES.grill,
  grill: THEMES.bistro,
  noir: THEMES.classic,
};

function paletteTokens(t: Theme, serif: boolean, accent: string): Record<`--${string}`, string> {
  return {
    "--background": t.ground,
    "--foreground": t.ink,
    "--card": t.card,
    "--card-foreground": t.ink,
    "--popover": t.card,
    "--popover-foreground": t.ink,
    "--secondary": t.soft,
    "--secondary-foreground": t.ink,
    "--muted": t.soft,
    "--muted-foreground": t.muted,
    "--accent": t.soft,
    "--accent-foreground": t.ink,
    "--text-2": t.text2,
    "--border": t.rule,
    "--input": t.input,
    "--destructive": t.danger,
    "--danger-bg": t.dangerBg,
    "--status-cooking": t.ink,
    // Guest pages never get the .dark class, so a dark theme brings its own status colours (globals.css .dark).
    ...(t.dark ? { "--status-new": "#F2542D", "--status-ready": "#6FCF97", "--ochre-text": "#F2542D", "--order-text": "#F2542D" } : {}),
    "--scrim": t.dark ? "rgb(0 0 0 / 0.6)" : "rgb(21 21 21 / 0.45)",
    "--font-display": serif ? "var(--nf-serif), Georgia, serif" : "var(--nf-sans), system-ui, sans-serif",
    // No colour set on a dark theme: the brand is the theme's own light ink, not black on black.
    ...brandTokens(t.dark && (!accent || accent.toUpperCase() === DEFAULT_BRAND) ? t.ink : accent, t.ground),
  };
}

/** Every CSS variable the guest app needs for this theme + accent. Same output feeds the guest page and the owner's live preview. */
export function themeTokens(id: string | null | undefined, accent: string): Record<`--${string}`, string> {
  const t = themeOf(id);
  return paletteTokens(t, t.serif, accent);
}

/** The same theme for the owner and staff screens, in the mode they chose. Sidebar follows the page. */
export function dashTokens(id: string | null | undefined, accent: string, dark: boolean): Record<`--${string}`, string> {
  const t = themeOf(id);
  const p = t.dark === dark ? t : TWINS[(id as ThemeId) in THEMES ? (id as ThemeId) : "classic"];
  if (!p) {
    // Tably's own dark surfaces (globals.css .dark); only the brand and font change.
    const ground = "#151515";
    return {
      "--font-display": t.serif ? "var(--nf-serif), Georgia, serif" : "var(--nf-sans), system-ui, sans-serif",
      ...brandTokens(!accent || accent.toUpperCase() === DEFAULT_BRAND ? "#F4F4F2" : accent, ground),
    };
  }
  const v = paletteTokens(p, t.serif, accent);
  return { ...v, "--sidebar": v["--background"], "--sidebar-foreground": v["--foreground"], "--sidebar-border": v["--border"], "--sidebar-accent": v["--secondary"], "--sidebar-accent-foreground": v["--foreground"], "--sidebar-primary": v["--brand"], "--sidebar-primary-foreground": v["--on-brand"], "--sidebar-ring": v["--ring"] };
}
