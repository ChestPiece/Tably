import { siteUrl } from "@/lib/site";
import type { MetadataRoute } from "next";

const SITE = siteUrl();

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/signup", "/login", "/terms", "/privacy"].map((p) => ({ url: `${SITE}${p}` }));
}
