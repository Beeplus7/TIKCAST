"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Camera,
  Eye,
  MonitorUp,
  Users,
  Radio,
  Square,
  Mic,
  Music2,
  Volume2,
  ShoppingBag,
  Activity,
  Wifi,
  LayoutGrid,
  Check,
  ShieldAlert,
  Disc3,
  Clapperboard,
  Headphones,
  ImagePlus,
  Podcast,
  Upload,
  User,
  Video,
  Gamepad2,
  Newspaper,
  ShoppingBag as ShopIcon,
  Film,
  Coffee,
} from "lucide-react";
import { useWebObs } from "@/hooks/useWebObs";
import type { BroadcastProfile, SceneName, StudioMode } from "@/lib/web-obs/types";
import { BROADCAST_PROFILES, WEB_OBS_SCENES } from "@/lib/web-obs/types";
import { obsApiBase } from "@/lib/obs-api";

const SCENE_ICON: Record<SceneName, typeof Camera> = {
  full: User,
  split: Users,
  reaction: Eye,
  news: Newspaper,
  shopping: ShopIcon,
  gaming: Gamepad2,
  dj: Disc3,
  movie: Film,
  brb: Coffee,
  imagewall: ImagePlus,
};

const WALLPAPERS = [
  { id: "neon", name: "Neon Grid", css: "linear-gradient(135deg,#12001f 0%,#3b0a4a 35%,#ff2a3c 72%,#00e5ff 100%)" },
  { id: "studio", name: "Studio Dark", css: "linear-gradient(160deg,#0a0f12 0%,#1a2b33 55%,#0e3a44 100%)" },
  { id: "sunset", name: "Sunset Pop", css: "linear-gradient(135deg,#ff5a4d 0%,#ff8a00 38%,#7a1cff 78%,#00e5ff 100%)" },
  { id: "mint", name: "Mint Room", css: "linear-gradient(135deg,#04251f 0%,#0a6a5a 45%,#00e5ff 100%)" },
  { id: "rose", name: "Rose Live", css: "linear-gradient(135deg,#2a0018 0%,#a81a5a 48%,#ff2a3c 100%)" },
  { id: "blue", name: "News Blue", css: "linear-gradient(135deg,#020a2a 0%,#123a8a 55%,#00c2ff 100%)" },
];

const PRODUCTS = [
  { id: 1, name: "Glow Serum — 30ml", price: "$24.00", tag: "BESTSELLER", color: "#ff2a3c" },
  { id: 2, name: "Studio Mic — USB-C", price: "$49.00", tag: "NEW", color: "#00e5ff" },
  { id: 3, name: "Neon Hoodie — Black", price: "$38.00", tag: "LOW STOCK", color: "#ffb020" },
];

const MODE_UI: { id: StudioMode; label: string }[] = [
  { id: "web", label: "WEB STUDIO" },
  { id: "desktop", label: "DESKTOP OBS" },
  { id: "auto", label: "AUTO" },
];

export function WebObsStudio({ obsConnected = false }: { obsConnected?: boolean }) {
  const canvasHost = useRef<HTMLCanvasElement | null>(null);
  const [canvasEl, setCanvasEl] = useState<HTMLCanvasElement | null>(null);
  const obs = useWebObs(canvasEl);
  const uploadRef = useRef<HTMLInputElement | null>(null);
  const profileMeta = BROADCAST_PROFILES.find((p) => p.id === obs.broadcastProfile);
  const [wallpaper, setWallpaper] = useState(WALLPAPERS[0]);
  const [mic, setMic] = useState(72);
  const [music, setMusic] = useState(48);
  const [videoVol, setVideoVol] = useState(60);
  const [product, setProduct] = useState(PRODUCTS[0]);
  const [kill, setKill] = useState(false);
  const [obsUp, setObsUp] = useState(obsConnected);
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (canvasHost.current) setCanvasEl(canvasHost.current);
  }, []);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [obs.logs]);

  useEffect(() => {
    obs.setGains(mic, music, videoVol);
  }, [mic, music, videoVol, obs]);

  useEffect(() => {
    const api = obsApiBase();
    if (!api) return;
    const tick = async () => {
      try {
        const r = await fetch(`${api}/stream/config`);
        const j = await r.json();
        setObsUp(!!j.obsConnected);
      } catch {
        setObsUp(false);
      }
    };
    tick();
    const id = setInterval(tick, 8000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (obs.mode === "auto" && !obsUp && !obs.cameraOn) {
      void obs.startCamera();
      obs.pushLog("AUTO — desktop OBS down, Web OBS camera started");
    }
  }, [obs.mode, obsUp, obs.cameraOn, obs]);

  const effective = obs.resolveMode(obsUp);
  const sceneObj = WEB_OBS_SCENES.find((s) => s.id === obs.scene) || WEB_OBS_SCENES[0];
  const goLiveLabel = (() => {
    if (obs.live) return "■ STOP";
    switch (obs.broadcastProfile) {
      case "dj_audio":
        return "● GO LIVE · DJ audio";
      case "audio_cam":
        return "● GO LIVE · Audio + cam";
      case "image_wall":
        return "● GO LIVE · Image wall";
      default:
        return "● GO LIVE · Studio";
    }
  })();

  const changeScene = (id: SceneName) => {
    const t0 = performance.now();
    obs.applyLayout(id);
    if (effective === "desktop" && obsUp) {
      const label = WEB_OBS_SCENES.find((s) => s.id === id)?.label || id;
      void fetch(`${process.env.NEXT_PUBLIC_OBS_CONTROLLER_URL}/scene`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sceneName: label === "Split" ? "Split Screen" : label === "Movie" ? "Movie Mode" : label === "DJ Radio" ? "DJ Radio" : label }),
      }).catch(() => undefined);
    }
    const ms = Math.round(performance.now() - t0);
    obs.pushLog(`Layout applied in ${ms}ms`);
  };

  const changeWall = (w: (typeof WALLPAPERS)[0]) => {
    setWallpaper(w);
    obs.setWallpaper(w);
    if (effective === "desktop" && obsUp) {
      void fetch(`${process.env.NEXT_PUBLIC_OBS_CONTROLLER_URL}/wallpaper`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ wallpaperName: w.name }),
      }).catch(() => undefined);
    }
  };

  const pinProduct = (p: (typeof PRODUCTS)[0]) => {
    setProduct(p);
    obs.setOverlay({
      shopVisible: true,
      productTitle: p.name,
      productPrice: p.price,
      productTag: p.tag,
      productColor: p.color,
    });
    changeScene("shopping");
  };

  const onGoLive = async () => {
    if (kill) {
      obs.pushLog("Kill Switch is ON — clear it to go live");
      return;
    }
    if (effective === "desktop" && obsUp) {
      const path = obs.live ? "/stream/stop" : "/stream/start";
      await fetch(`${process.env.NEXT_PUBLIC_OBS_CONTROLLER_URL}${path}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      }).catch(() => undefined);
      obs.pushLog(obs.live ? "Desktop OBS stream stopped" : "Desktop OBS GO LIVE");
      return;
    }
    await obs.goLive();
  };

  return (
    <div className="min-h-screen bg-[#060809] text-[#f2f6f7]">
      <header className="sticky top-0 z-40 border-b border-[#242f36] bg-[#0a0e11]/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1480px] flex-wrap items-center gap-2 px-3 py-2.5 sm:px-4 lg:px-5 sm:gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-[#ff2a3c] text-[18px] font-black text-white shadow-[0_0_22px_rgba(255,42,60,.45)]">
              T
            </div>
            <div className="min-w-0 leading-none">
              <h1 className="truncate text-[clamp(16px,2.2vw,21px)] font-bold tracking-tight">
                TIKCAST <span className="text-[#ff2a3c]">LIVE</span>{" "}
                <span className="hidden text-[13px] font-medium text-white/40 sm:inline">Web OBS</span>
              </h1>
              <p className="mt-1 truncate text-[11px] text-[#9aaab3] sm:text-[12px]">Open Browser. Go Live Like TV.</p>
            </div>
          </div>

          <div className="order-3 flex w-full items-center rounded-full border border-[#242f36] bg-[#11171b] p-1 text-[11px] font-bold sm:order-none sm:w-auto sm:text-[12px]">
            {MODE_UI.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  obs.setMode(m.id);
                  obs.pushLog(`Mode → ${m.label}`);
                }}
                className={`whitespace-nowrap rounded-full px-3 py-1.5 transition sm:px-3.5 ${
                  obs.mode === m.id ? "bg-white text-black shadow" : "text-[#9aaab3] hover:text-white"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="ml-auto flex flex-wrap items-center gap-1.5 sm:gap-2">
            <Link
              href="/command-center"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#00e5ff]/35 bg-[#00e5ff]/10 px-3 py-2 text-[12px] font-bold text-[#00e5ff] transition hover:bg-[#00e5ff]/20"
            >
              <Clapperboard size={14} /> Command Center
            </Link>
            <span className="hidden items-center gap-1.5 rounded-full border border-[#2ee86b]/25 bg-[#2ee86b]/10 px-2.5 py-1 text-[11px] font-bold text-[#2ee86b] lg:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-[#2ee86b]" />
              {effective === "web" ? "WEB STUDIO ACTIVE" : effective === "desktop" ? "DESKTOP OBS" : "AUTO"}
            </span>
            {effective !== "web" && (
              <span
                className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold md:inline-flex ${
                  obsUp ? "border-[#2ee86b]/25 bg-[#2ee86b]/10 text-[#2ee86b]" : "border-white/10 bg-white/5 text-[#9aaab3]"
                }`}
              >
                OBS {obsUp ? "UP" : "DOWN"}
              </span>
            )}
            <span className="hidden items-center gap-1.5 rounded-full border border-[#00e5ff]/25 bg-[#00e5ff]/10 px-2.5 py-1 text-[11px] font-bold text-[#00e5ff] xl:inline-flex">
              <Wifi size={12} />
              {obs.live ? "LIVEKIT ON AIR" : "LIVEKIT READY"}
            </span>
          </div>

          <div className="mt-1 flex w-full gap-2 sm:mt-0 sm:w-auto">
            <Link
              href="/command-center"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-[12px] font-bold text-white sm:hidden"
            >
              <Clapperboard size={14} /> Studio
            </Link>
            <button
              type="button"
              onClick={() => (obs.cameraOn ? obs.stopCamera() : void obs.startCamera())}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-[12px] font-bold sm:flex-none ${
                obs.cameraOn ? "border-[#00e5ff] bg-[#00e5ff] text-black" : "border-white/15 bg-white/5 text-white"
              }`}
            >
              <Camera size={14} /> {obs.cameraOn ? "Camera On" : "Start Camera"}
            </button>
            <button
              type="button"
              onClick={() => void obs.toggleScreen()}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-[12px] font-bold sm:flex-none ${
                obs.screenOn ? "border-white bg-white text-black" : "border-white/15 bg-white/5 text-white"
              }`}
            >
              <MonitorUp size={14} /> {obs.screenOn ? "Sharing" : "Share Screen"}
            </button>
            <button
              type="button"
              onClick={() => void onGoLive()}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-[12px] font-black tracking-wide text-white sm:flex-none ${
                obs.live ? "border border-white/20 bg-[#333]" : "bg-[#ff2a3c] shadow-[0_6px_20px_rgba(255,42,60,.4)]"
              }`}
            >
              {obs.live ? (
                <>
                  <Square size={13} className="fill-white" /> STOP
                </>
              ) : (
                <>
                  <Radio size={14} /> {goLiveLabel}
                </>
              )}
            </button>
          </div>
        </div>
        <div className="bg-[#ff2a3c] px-3 py-1 text-center text-[11px] font-bold tracking-wide text-white sm:text-[12px]">
          {obs.live ? (
            <span className="inline-flex items-center gap-2">
              <span className="live-dot h-2 w-2 rounded-full bg-white" /> ● ON AIR — {sceneObj.label}
              {obs.creds?.room ? ` • room ${obs.creds.room}` : ""}
            </span>
          ) : kill ? (
            "⛔ KILL SWITCH ACTIVE — OUTPUT CUT"
          ) : (
            `● PREVIEW — ${profileMeta?.label || "Studio"} · LiveKit → TikTok RTMP`
          )}
        </div>
      </header>

      <main className="mx-auto max-w-[1480px] px-3 pb-6 pt-4 sm:px-4 lg:px-5">
        {obs.error && (
          <div className="mb-3 rounded-xl border border-[#ff2a3c]/40 bg-[#ff2a3c]/10 px-3 py-2 text-[12px] text-[#ff7a86]">
            {obs.error}
          </div>
        )}

        <div className="grid items-start gap-4 lg:grid-cols-[268px_minmax(0,1fr)_300px]">
          <aside className="space-y-4 lg:sticky lg:top-[118px]">
            <section className="overflow-hidden rounded-2xl border border-[#242f36] bg-[#0c1013]">
              <div className="flex items-center justify-between border-b border-[#242f36] px-4 py-3">
                <h2 className="flex items-center gap-2 text-[13px] font-bold tracking-wider">
                  <LayoutGrid size={15} className="text-[#00e5ff]" /> SCENE SWITCHER
                </h2>
                <span className="mono text-[10px] text-[#2ee86b]">● {WEB_OBS_SCENES.length} SCENES</span>
              </div>
              <div className="grid grid-cols-2 gap-2 p-2.5 lg:grid-cols-1">
                {WEB_OBS_SCENES.map((s) => {
                  const active = obs.scene === s.id;
                  const Icon = SCENE_ICON[s.id];
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        changeScene(s.id);
                        if (s.id === "imagewall") obs.setBroadcastProfile("image_wall");
                      }}
                      className={`group flex items-start gap-3 rounded-xl border px-3 py-3 text-left transition ${
                        active
                          ? "border-[#00e5ff]/60 bg-gradient-to-br from-[#00e5ff]/20 to-[#ff2a3c]/15 shadow-[0_8px_24px_rgba(0,229,255,.15)]"
                          : "border-[#242f36] bg-[#141b1f] hover:border-[#00e5ff]/40 hover:bg-[#181f24]"
                      }`}
                    >
                      <span
                        className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg ${
                          active ? "bg-[#00e5ff] text-black" : "bg-[#1a2228] text-[#00e5ff]"
                        }`}
                      >
                        <Icon size={18} />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[13px] font-bold leading-tight">{s.label}</span>
                        <span className={`mt-0.5 block text-[11px] leading-snug ${active ? "text-white/75" : "text-[#9aaab3]"}`}>
                          {s.hint}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="rounded-2xl border border-[#00e5ff]/25 bg-gradient-to-b from-[#00e5ff]/5 to-transparent p-4">
              <h2 className="mb-2 flex items-center gap-2 text-[13px] font-bold tracking-wider">
                <Podcast size={15} className="text-[#00e5ff]" /> GO LIVE MODE
              </h2>
              <p className="mb-3 text-[11px] leading-relaxed text-[#9aaab3]">
                Enterprise output presets — no desktop OBS required.
              </p>
              <div className="grid grid-cols-1 gap-2">
                {BROADCAST_PROFILES.map((p) => {
                  const on = obs.broadcastProfile === p.id;
                  const Icon =
                    p.id === "dj_audio"
                      ? Headphones
                      : p.id === "audio_cam"
                        ? Video
                        : p.id === "image_wall"
                          ? ImagePlus
                          : Clapperboard;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        obs.setBroadcastProfile(p.id as BroadcastProfile);
                        if (p.id === "dj_audio" || p.id === "audio_cam") changeScene("dj");
                        if (p.id === "image_wall") changeScene("imagewall");
                      }}
                      className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${
                        on
                          ? "border-[#ff2a3c]/70 bg-[#ff2a3c]/15"
                          : "border-[#242f36] bg-[#141b1f] hover:border-white/20"
                      }`}
                    >
                      <Icon size={16} className={on ? "text-[#ff2a3c]" : "text-[#9aaab3]"} />
                      <span className="min-w-0">
                        <span className="block text-[12px] font-bold">{p.label}</span>
                        <span className="block text-[10px] text-[#9aaab3]">{p.desc}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="rounded-2xl border border-[#242f36] bg-[#0c1013] p-4">
              <h2 className="mb-3 flex items-center gap-2 text-[13px] font-bold tracking-wider">
                <Mic size={15} className="text-[#ff2a3c]" /> SOURCES
              </h2>
              <label className="mb-3 block">
                <span className="mb-1.5 flex justify-between text-[12px] text-[#9aaab3]">
                  <span>Mic</span>
                  <b className="mono text-white">{mic}%</b>
                </span>
                <input type="range" min={0} max={100} value={mic} onChange={(e) => setMic(Number(e.target.value))} className="w-full" />
              </label>
              <label className="mb-3 block">
                <span className="mb-1.5 flex justify-between text-[12px] text-[#9aaab3]">
                  <span className="flex items-center gap-1.5">
                    <Music2 size={13} /> Music
                  </span>
                  <b className="mono text-white">{music}%</b>
                </span>
                <input type="range" min={0} max={100} value={music} onChange={(e) => setMusic(Number(e.target.value))} className="w-full" />
              </label>
              <div>
                <p className="mb-1.5 text-[12px] text-[#9aaab3]">Wallpaper</p>
                <select
                  value={wallpaper.id}
                  onChange={(e) => changeWall(WALLPAPERS.find((w) => w.id === e.target.value)!)}
                  className="w-full rounded-lg border border-[#26333c] bg-[#0c1114] px-2.5 py-2 text-[13px]"
                >
                  {WALLPAPERS.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
            </section>
          </aside>

          <section className="min-w-0">
            <div className="overflow-hidden rounded-2xl border border-[#242f36] bg-[#0c1013]">
              <div className="flex flex-wrap items-center gap-2 border-b border-[#242f36] px-3 py-2.5 sm:px-4">
                <span className="mono hidden text-[11px] text-[#9aaab3] sm:inline">1080 × 1920 • 30fps</span>
                <span className="ml-auto flex items-center gap-1.5 text-[11px] font-bold">
                  <span className={`h-2 w-2 rounded-full ${obs.live ? "bg-[#ff2a3c] blink" : "bg-[#ffb020]"}`} />
                  {obs.live ? "LIVE" : "STANDBY"}
                </span>
              </div>
              <div className="bg-[#07090b] p-3 sm:p-4">
                <div className="relative mx-auto aspect-[9/16] w-full max-w-[430px] overflow-hidden rounded-[22px] border-2 border-[#2a363f] shadow-[0_20px_60px_rgba(0,0,0,.6)]">
                  <canvas ref={canvasHost} className="h-full w-full object-cover" width={1080} height={1920} />
                </div>
                <p className="mono mt-2.5 text-center text-[11px] text-[#6d7d87]">
                  Canvas Compositor — {sceneObj.label} • {wallpaper.name} • real camera when started
                </p>
              </div>
              <div className="space-y-3 border-t border-[#242f36] p-3 sm:p-4">
                <button
                  type="button"
                  onClick={() => void onGoLive()}
                  className={`w-full rounded-xl py-3 text-[13px] font-black tracking-wide text-white ${
                    obs.live ? "bg-[#333]" : "bg-[#ff2a3c] shadow-[0_8px_22px_rgba(255,42,60,.4)]"
                  }`}
                >
                  {obs.live ? "■ STOP STREAM" : goLiveLabel}
                </button>
              </div>
            </div>
          </section>

          <aside className="space-y-4 lg:sticky lg:top-[118px]">
            <section className="rounded-2xl border border-[#242f36] bg-[#0c1013] p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-[13px] font-bold tracking-wider">
                  <Volume2 size={15} className="text-[#00e5ff]" /> AUDIO MIXER
                </h2>
                <span className="mono text-[10px] text-[#2ee86b]">● LIVE METERS</span>
              </div>
              {[
                { label: "Mic", val: mic, set: setMic, color: "#00e5ff", lvl: obs.levels.mic },
                { label: "Music", val: music, set: setMusic, color: "#ff2a3c", lvl: obs.levels.music },
                { label: "Video", val: videoVol, set: setVideoVol, color: "#ffb020", lvl: obs.levels.video },
              ].map((a) => (
                <div key={a.label} className="mb-3 last:mb-0">
                  <div className="mb-1.5 flex justify-between text-[12px]">
                    <span className="font-semibold">{a.label}</span>
                    <span className="mono text-[#9aaab3]">{a.val}%</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={a.val}
                      onChange={(e) => a.set(Number(e.target.value))}
                      className="flex-1"
                    />
                    <div className="h-2.5 w-[72px] shrink-0 overflow-hidden rounded-full bg-[#1a2228]">
                      <div className="h-full rounded-full transition-all duration-300" style={{ width: `${a.lvl}%`, background: a.color }} />
                    </div>
                  </div>
                </div>
              ))}
            </section>

            <section className="rounded-2xl border border-[#242f36] bg-[#0c1013] p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="text-[13px] font-bold tracking-wider">IMAGE WALL</h2>
                <button
                  type="button"
                  onClick={() => uploadRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#00e5ff]/40 bg-[#00e5ff]/10 px-2.5 py-1.5 text-[10px] font-bold text-[#00e5ff]"
                >
                  <Upload size={12} /> Upload
                </button>
                <input
                  ref={uploadRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) obs.uploadWallpaperImage(f);
                    e.target.value = "";
                  }}
                />
              </div>
              <p className="mb-2 text-[11px] text-[#9aaab3]">Preset gradients or your brand image (JPG/PNG).</p>
              <div className="grid grid-cols-3 gap-2">
                {WALLPAPERS.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => changeWall(w)}
                    className={`relative aspect-[3/4] overflow-hidden rounded-xl border-2 transition ${
                      wallpaper.id === w.id ? "border-white shadow-[0_0_0_2px_#00e5ff]" : "border-transparent hover:border-white/40"
                    }`}
                    style={{ background: w.css }}
                  >
                    <span className="absolute inset-x-0 bottom-0 bg-black/60 px-1 py-1 text-center text-[9px] font-bold leading-tight">
                      {w.name}
                    </span>
                    {wallpaper.id === w.id && (
                      <span className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-white text-black">
                        <Check size={12} />
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-[#242f36] bg-[#0c1013] p-4">
              <h2 className="mb-3 flex items-center gap-2 text-[13px] font-bold tracking-wider">
                <ShoppingBag size={15} className="text-[#ff2a3c]" /> SHOP OVERLAY
              </h2>
              <div className="space-y-2">
                {PRODUCTS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => pinProduct(p)}
                    className={`flex w-full items-center gap-2.5 rounded-xl border p-2 text-left transition ${
                      product.id === p.id ? "border-[#ff2a3c] bg-[#ff2a3c]/10" : "border-[#242f36] bg-[#141b1f]"
                    }`}
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg font-black text-white" style={{ background: p.color }}>
                      {p.name[0]}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] font-bold">{p.name}</span>
                      <span className="text-[11px] text-[#9aaab3]">
                        {p.price} • {p.tag}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </section>
          </aside>
        </div>

        <section className="mt-4 overflow-hidden rounded-2xl border border-[#242f36] bg-[#0c1013]">
          <div className="flex flex-wrap items-center gap-2 border-b border-[#242f36] px-4 py-3">
            <h2 className="flex items-center gap-2 text-[13px] font-bold tracking-wider">
              <Activity size={14} /> TERMINAL LOG
            </h2>
            <button
              type="button"
              onClick={() => {
                const next = !kill;
                setKill(next);
                if (next) {
                  if (obs.live) void obs.goLive();
                  changeScene("brb");
                  obs.pushLog("⛔ KILL SWITCH — cut to BRB");
                } else obs.pushLog("Kill Switch cleared");
              }}
              className={`ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-black ${
                kill ? "bg-[#2ee86b] text-black" : "bg-[#ff2a3c] text-white"
              }`}
            >
              <ShieldAlert size={13} /> {kill ? "CLEAR KILL SWITCH" : "KILL SWITCH"}
            </button>
          </div>
          <div ref={logRef} className="mono h-[210px] overflow-y-auto bg-[#07090b] p-4 text-[12px] leading-relaxed">
            {obs.logs.length === 0 && <p className="text-[#6d7d87]">[WEB OBS] Canvas 1080×1920 @30fps — compositor ready</p>}
            {obs.logs.map((l, i) => (
              <p key={i} className="break-words text-white/90">
                {l}
              </p>
            ))}
            <p className="mt-1 text-[#2ee86b]">
              ▊ <span className="blink">ready_</span>
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
