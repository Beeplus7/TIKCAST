import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/landing/SiteHeader";

export const metadata: Metadata = {
  title: "Privacy Policy — TIKCAST LIVE",
  description: "How TIKCAST LIVE collects, uses, and protects your data.",
};

export default function PrivacyPage() {
  return (
    <>
      <SiteHeader eyebrow="LEGAL" ctaHref="/command-center" ctaLabel="Open Studio" />
      <main className="mx-auto max-w-3xl px-5 py-12 text-white/85">
        <h1 className="font-display text-3xl text-white">Privacy Policy</h1>
        <p className="mt-2 text-sm text-white/50">Last updated: 28 November 2026</p>
        <div className="mt-8 space-y-6 text-sm leading-relaxed">
          <p>
            TIKCAST LIVE (&quot;TIKCAST&quot;, &quot;we&quot;) operates{" "}
            <a className="text-[#22e6ff]" href="https://tikcast.cloud">
              tikcast.cloud
            </a>{" "}
            and related creator studio services. This policy explains what we collect when you use our
            site, studio, music bank, and TikTok integrations.
          </p>
          <section>
            <h2 className="text-lg font-semibold text-white">What we collect</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-white/75">
              <li>Account and profile information you provide (e.g. email, display name).</li>
              <li>
                OAuth tokens when you connect TikTok or Audiomack for licensed music—stored securely
                and used only to fetch permitted catalog data.
              </li>
              <li>Studio usage logs (scenes, playlists, moderation events) to run the service.</li>
              <li>Technical data: IP address, browser type, and cookies needed for login and security.</li>
            </ul>
          </section>
          <section>
            <h2 className="text-lg font-semibold text-white">How we use data</h2>
            <p className="text-white/75">
              We use data to operate the command center, Web OBS, music bank, and live workflows you
              request; to enforce our safety policies; and to comply with law. We do not sell personal
              data.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-semibold text-white">Third parties</h2>
            <p className="text-white/75">
              We use Supabase (hosting/database), infrastructure providers, and TikTok&apos;s APIs when you
              choose to connect your account. Their policies apply to data processed on their systems.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-semibold text-white">Your rights</h2>
            <p className="text-white/75">
              You may request access, correction, or deletion of your data by contacting us. You may
              disconnect TikTok or other providers at any time in the studio or via TikTok app settings.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-semibold text-white">Contact</h2>
            <p className="text-white/75">
              Privacy:{" "}
              <a className="text-[#22e6ff]" href="mailto:privacy@tikcast.cloud">
                privacy@tikcast.cloud
              </a>
              .{" "}
              <Link className="text-[#22e6ff]" href="/terms">
                Terms of Service
              </Link>
            </p>
          </section>
        </div>
      </main>
    </>
  );
}