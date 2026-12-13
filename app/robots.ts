import { siteUrl } from "@/lib/site";
import type { MetadataRoute } from "next";

const SITE = siteUrl();

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/staff", "/t/", "/reset-password"] },
    sitemap: `${SITE}/sitemap.xml`,
  };
}
