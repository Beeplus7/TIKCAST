import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/terms",
          "/privacy",
          "/about",
          "/readiness",
          "/production",
          "/live-test",
          "/features",
          "/pricing",
        ],
        disallow: ["/login", "/api/"],
      },
      {
        userAgent: "facebookexternalhit",
        allow: "/",
      },
      {
        userAgent: "meta-externalagent",
        allow: "/",
      },
      {
        userAgent: "Facebot",
        allow: "/",
      },
    ],
    sitemap: "https://tikcast.cloud/sitemap.xml",
    host: "https://tikcast.cloud",
  };
}
