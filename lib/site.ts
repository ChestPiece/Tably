// Public origin for links we print or email. Env first (Vercel), no trailing slash, so `${siteUrl()}/t/x` never has "//".
export function siteUrl(fallback = "https://usetably.vercel.app"): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || fallback).replace(/\/+$/, "");
}
