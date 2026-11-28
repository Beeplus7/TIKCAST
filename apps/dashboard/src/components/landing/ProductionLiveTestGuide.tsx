"use client";

import Link from "next/link";
import { SiteHeader } from "./SiteHeader";

const GRADIENT =
  "linear-gradient(102deg, #22e6ff 0%, #2eff8f 28%, #ffc247 55%, #ff2a4d 82%, #a678ff 100%)";

type Step = {
  n: number;
  title: string;
  why: string;
  do: string[];
  check: string;
  link?: { href: string; label: string };
  block?: boolean;
};

const STEPS: Step[] = [
  {
    n: 1,
    title: "Confirm production is up",
    why: "Nothing else matters if the public site or engines are down.",
    do: [
      "Open https://tikcast.aikova.co.uk — home should load over HTTPS.",
      "Open /readiness — you should see TEST PRODUCTION LIVE with dual scores.",
      "Open /command-center — studio shell should render with stack chips.",
    ],
    check: "Home, /readiness, and /command-center all return 200 over HTTPS.",
    link: { href: "https://tikcast.aikova.co.uk/readiness", label: "Open readiness" },
  },
  {
    n: 2,
    title: "Verify Supabase schema (already applied)",
    why: "Shop, music, schedules, and realtime need the 22 tables live.",
    do: [
      "On readiness, Supabase section should show APPLIED / 22 tables live.",
      "In Command Center, SHOP and MUSIC chips should show UP with counts.",
      "Optional: Supabase Table Editor → channels / shop_products / music_tracks have seed rows.",
    ],
    check: "SHOP shows 3 SKUs · MUSIC shows 2 cleared tracks · no NO SCHEMA.",
    link: { href: "https://tikcast.aikova.co.uk/command-center", label: "Open studio" },
  },
  {
    n: 3,
    title: "Studio shop live test",
    why: "Proves browser → nginx → shop-engine → Supabase → (mock) OBS overlay path.",
    do: [
      "In LIVE SHOP, confirm products: TIKCAST Cap, Neon Hoodie, On-Air Mic Pack.",
      "Click Show Now on Cap — badge should mark it showing; terminal log updates.",
      "Toggle Auto 60s once, then Hide overlay.",
    ],
    check: "Show Now succeeds without “:3002 running?” errors. Queue reflects is_showing.",
  },
  {
    n: 4,
    title: "Studio music bank live test",
    why: "Proves cleared-catalog play path and personal-stream block.",
    do: [
      "Confirm Neon After Hours + Lofi Desk appear as CLEARED.",
      "Press Play on Neon After Hours — now-playing strip should appear.",
      "Click Spotify (blocked) — must show blocked alert (not play).",
      "Optional: DJ Mode once, then Pause.",
    ],
    check: "Cleared track plays · personal Spotify/iTunes stays blocked.",
  },
  {
    n: 5,
    title: "Enable real OBS WebSocket (local Mac)",
    why: "Without :4455, scene / wallpaper / stream calls stay mock. OBS runs on your Mac, not the VPS.",
    do: [
      "Open OBS Studio (already installed).",
      "Tools → WebSocket Server Settings → Enable → Port 4455 → set a password.",
      "Put that password in local TIKCAST-LIVE/.env as OBS_WEBSOCKET_PASSWORD=…",
      "Restart local obs-controller: npm run dev:obs (or full npm run studio).",
      "Hit http://127.0.0.1:3011/health — obsConnected must be true.",
    ],
    check: "obsConnected:true · Command Center OBS chip UP (when probing local controller).",
    block: true,
  },
  {
    n: 6,
    title: "Scene + kill-switch smoke (with OBS connected)",
    why: "Confirms Command Center can drive real program scenes.",
    do: [
      "Create OBS scenes named like Studio: Full Cam, Split Screen, Shopping, DJ Radio, BRB…",
      "From Command Center, switch scenes — OBS program scene should follow.",
      "Press KILL SWITCH — must cut to BRB and stop stream intent.",
      "Press GO LIVE to recover.",
    ],
    check: "OBS scene changes match studio clicks; kill switch lands on BRB.",
    block: true,
  },
  {
    n: 7,
    title: "Paste real TikTok RTMP credentials",
    why: "Current .env still has placeholder rtmp://... and empty stream key — goLiveReady stays false.",
    do: [
      "In TikTok Live Studio / LIVE center, copy Server URL + Stream Key.",
      "Set on Mac .env AND VPS /var/www/tikcast/.env:",
      "  TIKTOK_RTMP_URL=rtmp://…",
      "  TIKTOK_STREAM_KEY=…",
      "In OBS: Settings → Stream → Custom → paste URL + key (or let OBS manage TikTok).",
      "Restart tikcast-obs on VPS if using server-side gate: pm2 restart tikcast-obs",
    ],
    check: "/engines/obs/stream/config shows rtmpConfigured:true (and goLiveReady when OBS up).",
    block: true,
  },
  {
    n: 8,
    title: "End-to-end on-air smoke",
    why: "Full production live test: public web + studio + OBS + TikTok.",
    do: [
      "Start playlist item in Command Center.",
      "Show a shop product + play a cleared track.",
      "GO LIVE / Start Stream in OBS toward TikTok.",
      "Confirm TikTok preview receives video; chat/gifts still demo until TikTok ingest wired.",
      "KILL SWITCH once mid-test, then recover.",
    ],
    check: "TikTok receives picture · studio chips green · kill switch recoverable.",
    block: true,
  },
  {
    n: 9,
    title: "Optional: tighten RLS before public accounts",
    why: "RLS is on (88%) but many policies allow any authenticated user across all channels.",
    do: [
      "Before inviting creators, apply owner-scoped policies (channel.owner_id = auth.uid()).",
      "Keep service role for engines; keep public read only for active shop products.",
      "Re-check anon cannot insert channels; authenticated only own channel.",
    ],
    check: "Readiness sb-rls can move to 100% after owner-scoped migration.",
  },
];

export function ProductionLiveTestGuide() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SiteHeader eyebrow="LIVE TEST GUIDE" ctaHref="/command-center" ctaLabel="Open Studio" />

      <section className="relative overflow-hidden border-b border-white/10">
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            background:
              "radial-gradient(ellipse 80% 55% at 15% 0%, rgba(34,230,255,.22), transparent 55%), radial-gradient(ellipse 60% 45% at 90% 10%, rgba(255,42,77,.18), transparent 50%)",
          }}
        />
        <div className="relative mx-auto max-w-[900px] px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="rounded-full px-3 py-1 text-[11px] font-bold text-[#050507]"
              style={{ background: GRADIENT }}
            >
              WEB ARTIFACT · STEP GUIDE
            </span>
            <span className="rounded-full border border-[#2eff8f]/35 bg-[#2eff8f]/10 px-3 py-1 text-[11px] font-semibold text-[#2eff8f]">
              Production live test
            </span>
          </div>
          <h1 className="font-display mt-5 text-[clamp(2rem,5vw,3.2rem)] leading-[0.95] tracking-tight">
            TIKCAST <span className="text-[#22e6ff]">LIVE</span>
            <br />
            <span className="text-white/90">production live test</span>
          </h1>
          <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-white/65">
            Step-by-step path from public HTTPS site → Supabase-backed studio → real OBS → TikTok
            RTMP. Follow in order. Orange steps need your credentials or local OBS.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link
              href="/readiness"
              className="rounded-full px-4 py-2 text-[12px] font-bold text-[#050507]"
              style={{ background: GRADIENT }}
            >
              Open /readiness
            </Link>
            <a
              href="https://tikcast.aikova.co.uk/command-center"
              className="rounded-full border border-white/15 px-4 py-2 text-[12px] font-bold hover:bg-white/5"
            >
              Studio
            </a>
            <a
              href="https://tikcast.aikova.co.uk/engines/obs/stream/config"
              className="rounded-full border border-white/15 px-4 py-2 text-[12px] font-bold hover:bg-white/5"
            >
              Go-live JSON
            </a>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[900px] px-4 py-8 sm:px-6 lg:px-8">
        <div className="space-y-4">
          {STEPS.map((s) => (
            <article
              key={s.n}
              id={`step-${s.n}`}
              className={`rounded-[24px] border p-5 sm:p-6 ${
                s.block
                  ? "border-[#ffc247]/35 bg-[rgba(255,194,71,0.06)]"
                  : "border-white/10 bg-[var(--surface)]"
              }`}
            >
              <div className="flex flex-wrap items-start gap-3">
                <div
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[13px] font-bold text-[#050507]"
                  style={{ background: GRADIENT }}
                >
                  {s.n}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[18px] font-extrabold tracking-tight">{s.title}</h2>
                    {s.block && (
                      <span className="rounded-full border border-[#ffc247]/40 bg-[#ffc247]/15 px-2 py-0.5 text-[10px] font-bold text-[#ffc247]">
                        NEEDS YOU
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[13px] text-white/55">{s.why}</p>
                  <ol className="mt-4 list-decimal space-y-1.5 pl-5 text-[13px] leading-relaxed text-white/80">
                    {s.do.map((line) => (
                      <li key={line} className="pl-1">
                        {line}
                      </li>
                    ))}
                  </ol>
                  <div className="mt-4 rounded-2xl border border-white/10 bg-black/30 px-3 py-2.5 text-[12px]">
                    <span className="font-bold text-[#2eff8f]">Pass check · </span>
                    <span className="text-white/70">{s.check}</span>
                  </div>
                  {s.link && (
                    <div className="mt-3">
                      <a
                        href={s.link.href}
                        className="text-[12px] font-bold text-[#22e6ff] hover:underline"
                      >
                        {s.link.label} →
                      </a>
                    </div>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>

        <div className="mt-8 rounded-[24px] border border-white/10 bg-[var(--surface)] p-5 sm:p-6">
          <h3 className="text-[15px] font-extrabold">Quick URLs</h3>
          <ul className="mt-3 space-y-1.5 text-[13px] text-white/70">
            <li>
              Production ·{" "}
              <a className="text-[#22e6ff]" href="https://tikcast.aikova.co.uk">
                tikcast.aikova.co.uk
              </a>
            </li>
            <li>
              Readiness ·{" "}
              <a className="text-[#22e6ff]" href="https://tikcast.aikova.co.uk/readiness">
                /readiness
              </a>
            </li>
            <li>
              Studio ·{" "}
              <a className="text-[#22e6ff]" href="https://tikcast.aikova.co.uk/command-center">
                /command-center
              </a>
            </li>
            <li>
              Go-live gate ·{" "}
              <a
                className="text-[#22e6ff]"
                href="https://tikcast.aikova.co.uk/engines/obs/stream/config"
              >
                /engines/obs/stream/config
              </a>
            </li>
            <li>Local studio stack · npm run studio · dashboard :3005</li>
          </ul>
        </div>
      </section>
    </div>
  );
}
