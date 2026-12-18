import { Globe, MapPin, Star } from "lucide-react";
import type { ReactNode } from "react";
import { useLang } from "@/lib/i18n";
import type { Restaurant } from "@/lib/types";

// Brand glyphs lucide no longer ships. 24px viewBox, currentColor.
const Insta = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden className="size-5">
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
  </svg>
);
const Fb = (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className="size-5">
    <path d="M14 8h3V4h-3a4 4 0 0 0-4 4v2H7v4h3v8h4v-8h3l1-4h-4V8.5c0-.3.2-.5.5-.5Z" />
  </svg>
);
const Tiktok = (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className="size-5">
    <path d="M16 3c.3 2.4 1.8 4 4 4.2v3.4a7.6 7.6 0 0 1-4-1.2v6.3A5.7 5.7 0 1 1 10.3 10v3.5a2.3 2.3 0 1 0 2.3 2.2V3H16Z" />
  </svg>
);

type Link = { href: string; label: string; icon: ReactNode; hue: string };

/**
 * Every public channel of the venue as one quiet row of round buttons on the theme's surface.
 * Neutral at rest so the venue's own colour leads; each lights up in its platform's colour on hover and press.
 */
export function VenueLinks({ restaurant: r, className = "" }: { restaurant: Restaurant; className?: string }) {
  const { t } = useLang();
  const links = [
    r.instagram && { href: `https://instagram.com/${r.instagram}`, label: "Instagram", icon: Insta, hue: "#DD2A7B" },
    r.facebook_url && { href: r.facebook_url, label: "Facebook", icon: Fb, hue: "#1877F2" },
    r.tiktok_url && { href: r.tiktok_url, label: "TikTok", icon: Tiktok, hue: "var(--foreground)" },
    r.website_url && { href: r.website_url, label: t("website"), icon: <Globe aria-hidden className="size-5" />, hue: "var(--brand-text)" },
    r.maps_url && { href: r.maps_url, label: t("findUs"), icon: <MapPin aria-hidden className="size-5" />, hue: "#1E8E3E" },
    r.google_review_url && { href: r.google_review_url, label: t("googleReview"), icon: <Star aria-hidden className="size-5" />, hue: "#E37400" },
  ].filter(Boolean) as Link[];
  if (!links.length) return null;
  return (
    <nav aria-label={t("followUs")} className={`flex items-center justify-center gap-3 ${className}`}>
      <span aria-hidden className="h-px max-w-10 flex-1 bg-border" />
      <ul className="flex flex-wrap justify-center gap-2">
        {links.map((l) => (
          <li key={l.label}>
            <a
              href={l.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={l.label}
              title={l.label}
              style={{ "--hue": l.hue } as React.CSSProperties}
              className="grid size-12 place-items-center rounded-full bg-card text-text-2 shadow-[0_1px_2px_rgb(0_0_0/0.06)] ring-1 ring-border transition-[color,box-shadow,transform] duration-fast ease-sufra hover:text-(--hue) hover:ring-(--hue)/40 active:scale-[0.94] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {l.icon}
            </a>
          </li>
        ))}
      </ul>
      <span aria-hidden className="h-px max-w-10 flex-1 bg-border" />
    </nav>
  );
}
