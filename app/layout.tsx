import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Cormorant, Figtree, Fraunces, Gulzar, IBM_Plex_Sans } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { LangProvider } from "@/lib/i18n";
import "./globals.css";

// Latin display (editorial serif, optical sizes). Arabic is one Nastaliq face (Gulzar, 400 only) for every role,
// no preload: most visitors never render Arabic. Arabic text gets its stack via :lang(ar) in globals.css.
const display = Fraunces({ subsets: ["latin"], axes: ["opsz"], variable: "--nf-display" });
const sans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--nf-sans" });
const arabic = Gulzar({ subsets: ["arabic"], weight: "400", variable: "--nf-arabic", preload: false });
// Plex without its "Fallback" face (local Arial over all Unicode). Arabic stacks put it first so digits and
// Latin words stay in Plex while Arabic letters fall through to Gulzar.
const LATIN = { "--nf-latin": sans.style.fontFamily.split(",")[0] } as React.CSSProperties;
// Venue vibes (lib/brand.ts VIBES): Latin display only, body stays Plex. None preload: only venues that pick them load them.
const bold = Bricolage_Grotesque({ subsets: ["latin"], variable: "--nf-bold", preload: false });
const clean = Figtree({ subsets: ["latin"], variable: "--nf-clean", preload: false });
const classic = Cormorant({ subsets: ["latin"], variable: "--nf-classic", preload: false });
const VIBE_FONTS = [bold, clean, classic].map((f) => f.variable).join(" ");

export const metadata: Metadata = {
  title: { default: "Tably", template: "%s · Tably" },
  description: "Order from your table.",
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
};

export const viewport: Viewport = { themeColor: "#F6F3EB", width: "device-width", initialScale: 1, viewportFit: "cover" };

// Sets <html lang/dir> from the cookie before first paint, so static pages need no cookie read.
const LANG_SCRIPT = `try{if(/(?:^|; )lang=ar(?:;|$)/.test(document.cookie)){var h=document.documentElement;h.lang="ar";h.dir="rtl"}}catch(e){}`;

// No cookies() here: it would make every route dynamic. Per-request routes wrap themselves in <CookieLang>.
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html suppressHydrationWarning lang="en" dir="ltr" className={`${display.variable} ${sans.variable} ${arabic.variable} ${VIBE_FONTS}`} style={LATIN}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: LANG_SCRIPT }} />
      </head>
      <body>
        <LangProvider initial="en">{children}</LangProvider>
        <Toaster richColors={false} position="bottom-center" mobileOffset={{ bottom: 96 }} />
      </body>
    </html>
  );
}
