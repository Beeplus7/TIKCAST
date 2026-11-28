import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/landing/SiteHeader";

export const metadata: Metadata = {
  title: "Terms of Service — TIKCAST LIVE",
  description: "Terms of Service for TIKCAST LIVE creator studio.",
};

export default function TermsPage() {
  return (
    <>
      <SiteHeader eyebrow="LEGAL" ctaHref="/command-center" ctaLabel="Open Studio" />
      <main className="mx-auto max-w-3xl px-5 py-12 text-white/85">
        <h1 className="font-display text-3xl text-white">Terms of Service</h1>
        <p className="mt-2 text-sm text-white/50">Last updated: 28 November 2026</p>
        <div className="mt-8 space-y-6 text-sm leading-relaxed text-white/75">
          <p>
            By using TIKCAST LIVE at{" "}
            <a className="text-[#22e6ff]" href="https://tikcast.cloud">
              tikcast.cloud
            </a>
            , you agree to these terms.
          </p>
          <section>
            <h2 className="text-lg font-semibold text-white">Service</h2>
            <p>
              TIKCAST provides a browser-based live studio (command center, Web OBS, music bank, shop
              overlays, and related tools) for creators streaming to platforms such as TikTok. Features
              may change as we improve the product.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-semibold text-white">Your responsibilities</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>You must follow TikTok&apos;s Community Guidelines and applicable laws when going live.</li>
              <li>Use only cleared/licensed music paths we provide (e.g. Audiomack, Cleared Library)—not personal streaming libraries for broadcast.</li>
              <li>Keep your account credentials and stream keys secure.</li>
            </ul>
          </section>
          <section>
            <h2 className="text-lg font-semibold text-white">Integrations</h2>
            <p>
              Connecting TikTok or other services is optional and subject to those providers&apos; terms. We
              may revoke access if integrations are misused or pose a security risk.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-semibold text-white">Disclaimer</h2>
            <p>
              The service is provided &quot;as is.&quot; We do not guarantee uninterrupted streams or specific
              TikTok account outcomes. You are responsible for your broadcast content.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-semibold text-white">Contact</h2>
            <p>
              Questions:{" "}
              <a className="text-[#22e6ff]" href="mailto:legal@tikcast.cloud">
                legal@tikcast.cloud
              </a>
              .{" "}
              <Link className="text-[#22e6ff]" href="/privacy">
                Privacy Policy
              </Link>
            </p>
          </section>
        </div>
      </main>
    </>
  );
}