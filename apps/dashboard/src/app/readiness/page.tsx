import type { Metadata } from "next";
import { ProductionReadinessPage } from "@/components/landing/ProductionReadinessPage";

const TITLE = "Production Readiness — TIKCAST LIVE";
const DESCRIPTION =
  "TIKCAST LIVE dual production score: MVP LIVE ~94% and Full Project Tree OS ~73%. Web OBS live at /web-obs · web_obs_sessions applied · shop/music bound. Priority: LiveKit keys, TikTok RTMP, on-air smoke.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true },
  },
  alternates: {
    canonical: "https://tikcast.aikova.co.uk/readiness",
  },
  openGraph: {
    type: "website",
    url: "https://tikcast.aikova.co.uk/readiness",
    siteName: "TIKCAST LIVE",
    title: TITLE,
    description: DESCRIPTION,
    locale: "en_GB",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
};

export default function ReadinessRoute() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: TITLE,
    description: DESCRIPTION,
    url: "https://tikcast.aikova.co.uk/readiness",
    isPartOf: {
      "@type": "WebSite",
      name: "TIKCAST LIVE",
      url: "https://tikcast.aikova.co.uk",
    },
    about: [
      "MVP LIVE 94%",
      "Full Project Tree OS 73%",
      "Web OBS Studio live — no install",
      "Supabase 23 tables including web_obs_sessions",
      "Open: LiveKit keys + TikTok RTMP for on-air egress",
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <article className="sr-only" aria-hidden="false">
        <h1>TIKCAST LIVE Production Readiness</h1>
        <p>{DESCRIPTION}</p>
        <ul>
          <li>MVP LIVE score: 94 percent</li>
          <li>Full Project Tree OS score: 73 percent</li>
          <li>Web OBS Studio live at https://tikcast.aikova.co.uk/web-obs</li>
          <li>Supabase schema applied with 23 tables including web_obs_sessions</li>
          <li>Open gaps: LiveKit API keys, TikTok RTMP stream key, on-air smoke test</li>
        </ul>
        <p>
          Live test guide at https://tikcast.aikova.co.uk/live-test. Command Center at
          https://tikcast.aikova.co.uk/command-center.
        </p>
      </article>
      <noscript>
        <main style={{ maxWidth: 720, margin: "2rem auto", padding: 16, fontFamily: "system-ui" }}>
          <h1>TIKCAST LIVE — Production Readiness</h1>
          <p>{DESCRIPTION}</p>
        </main>
      </noscript>
      <ProductionReadinessPage />
    </>
  );
}
