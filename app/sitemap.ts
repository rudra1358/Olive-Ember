import type { MetadataRoute } from "next";
import { resolveSiteUrl } from "@/lib/site-url";

const routes = ["/", "/menu", "/about", "/gallery", "/contact", "/privacy-policy", "/terms"];

export default function sitemap(): MetadataRoute.Sitemap {
  const base = resolveSiteUrl();
  return routes.map((path) => ({
    url: new URL(path, base).toString(),
    changeFrequency: path === "/menu" ? "weekly" : "monthly",
    priority: path === "/" ? 1 : path === "/menu" ? 0.9 : 0.6,
  }));
}
