import type { MetadataRoute } from "next";

const BASE = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || "https://tikcast.cloud";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    "/",
    "/readiness",
    "/production",
    "/live-test",
    "/command-center",
    "/web-obs",
    "/mixer",
    "/features",
    "/showcase",
    "/pricing",
    "/dj-radio",
    "/movie-mode",
    "/why-bans",
    "/about",
    "/terms",
    "/privacy",
  ];
  const now = new Date();
  return paths.map((path) => ({
    url: `${BASE}${path}`,
    lastModified: now,
    changeFrequency: path === "/readiness" ? "daily" : "weekly",
    priority: path === "/" || path === "/readiness" ? 1 : 0.7,
  }));
}
