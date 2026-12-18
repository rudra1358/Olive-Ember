import type { MetadataRoute } from "next";
import { site } from "@/data/site";
import { resolveSiteUrl } from "@/lib/site-url";

export default function robots(): MetadataRoute.Robots {
  const base = resolveSiteUrl();
  return {
    // Demo builds stay out of search results; a live client site is indexed.
    rules: site.demo.enabled ? { userAgent: "*", disallow: "/" } : { userAgent: "*", allow: "/", disallow: "/admin" },
    sitemap: new URL("/sitemap.xml", base).toString(),
  };
}
