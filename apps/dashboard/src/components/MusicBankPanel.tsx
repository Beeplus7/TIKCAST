"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ListMusic,
  Pause,
  Play,
  ShieldAlert,
  Volume2,
} from "lucide-react";
import { CHANNEL_ID } from "@/lib/supabase";
import { musicApiBase } from "@/lib/music-api";
import { LicensedMusicPlayer } from "@/lib/web-obs/music-playback";

const MUSIC_API = musicApiBase();
const BLOCK_MSG =
  "Personal streaming is for private listening only. Use Audiomack or Cleared Library for LIVE.";
type LiveProvider = "audiomack" | "cleared_library";

type Playlist = {
  id: string;
  name: string;
  provider: string;
  track_count?: number;
  music_playlist_items?: { order_index: number; music_tracks: Track | null }[];
};

type Track = {
  id: string;
  title: string;
  artist?: string | null;
  provider?: string | null;
  stream_url?: string | null;
  file_url?: string | null;
  is_cleared_for_live: boolean;
};

type Pad = {
  pad_slot: string;
  playlist_id?: string | null;
  is_playing?: boolean;
  volume?: number;
  music_playlists?: { name?: string; provider?: string } | null;
  music_tracks?: Track | null;
};

const SLOTS = ["M1", "M2", "M3", "M4", "M5", "M6"] as const;

export function MusicBankPanel({
  onLog,
  onNowPlaying,
}: {
  onLog?: (msg: string) => void;
  onNowPlaying?: (text: string | null) => void;
}) {
  const [connected, setConnected] = useState<Record<LiveProvider, boolean>>({
    audiomack: false,
    cleared_library: false,
  });
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [pads, setPads] = useState<Pad[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<LiveProvider | null>(null);
  const [loadTargets, setLoadTargets] = useState<Record<string, string>>({});
  const [playingSlot, setPlayingSlot] = useState<string | null>(null);
  const [nowPlaying, setNowPlaying] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [blockMsg, setBlockMsg] = useState<string | null>(null);
  const [vols, setVols] = useState<Record<string, number>>(
    Object.fromEntries(SLOTS.map((s) => [s, 76]))
  );
  const player = useRef(new LicensedMusicPlayer());

  const log = (m: string) => onLog?.(m);

  const refresh = useCallback(async () => {
    try {
      const [pRes, plRes, padRes, npRes] = await Promise.all([
        fetch(`${MUSIC_API}/music/providers?channel_id=${CHANNEL_ID}`),
        fetch(`${MUSIC_API}/music/playlists?channel_id=${CHANNEL_ID}`),
        fetch(`${MUSIC_API}/music/pads?channel_id=${CHANNEL_ID}`),
        fetch(`${MUSIC_API}/music/now-playing?channel_id=${CHANNEL_ID}`),
      ]);
      const pJson = await pRes.json().catch(() => ({}));
      const plJson = await plRes.json().catch(() => ({}));
      const padJson = await padRes.json().catch(() => ({}));
      const npJson = await npRes.json().catch(() => ({}));

      const next: Record<LiveProvider, boolean> = { audiomack: false, cleared_library: false };
      for (const p of pJson.providers || []) {
        if (p.is_connected && (p.provider === "audiomack" || p.provider === "cleared_library")) {
          next[p.provider as LiveProvider] = true;
        }
      }
      setConnected(next);
      setPlaylists(plJson.playlists || []);
      setPads(padJson.pads || []);
      if (npJson.overlay) {
        setNowPlaying(npJson.overlay);
        onNowPlaying?.(npJson.overlay);
        if (npJson.pad_slot) setPlayingSlot(npJson.pad_slot);
      }
    } catch {
      log("[MUSIC] Engine unreachable — is :3003 up?");
    }
  }, [log, onNowPlaying]);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 8000);
    return () => clearInterval(id);
  }, [refresh]);

  async function connect(provider: LiveProvider) {
    setBlockMsg(null);
    setMsg("");
    if (provider === "cleared_library") {
      const res = await fetch(`${MUSIC_API}/music/connect`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ provider, channel_id: CHANNEL_ID }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg(j.error || "Cleared Library connect failed");
        log(`[MUSIC] Cleared Library failed — ${j.error || res.status}`);
        return;
      }
      log("[MUSIC] Cleared Library connected — demo + YT Audio Library ingest");
      setMsg("Cleared Library ready — pick a playlist below.");
      await refresh();
      setSelectedProvider("cleared_library");
      return;
    }
    window.location.href = `/api/music/auth/audiomack?channel_id=${CHANNEL_ID}`;
  }

  async function tryBlocked(provider: string) {
    const res = await fetch(`${MUSIC_API}/music/block-check`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ provider, channel_id: CHANNEL_ID }),
    });
    const j = await res.json().catch(() => ({}));
    setBlockMsg(j.reason || BLOCK_MSG);
    log(`[BLOCK] Personal ${provider} connection blocked - Private only.`);
  }

  async function loadToPad(playlistId: string, pad_slot: string) {
    const res = await fetch(`${MUSIC_API}/music/pad/load`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        channel_id: CHANNEL_ID,
        playlist_id: playlistId,
        pad_slot,
        volume: (vols[pad_slot] || 76) / 100,
      }),
    });
    const j = await res.json();
    if (!res.ok) {
      setMsg(j.error || "Load failed");
      return;
    }
    log(`[MUSIC] Playlist Loaded to Pad ${pad_slot}`);
    setMsg(`Loaded playlist to Pad ${pad_slot}`);
    await refresh();
  }

  async function playPad(pad_slot: string, trackId?: string) {
    if (playingSlot === pad_slot) {
      await fetch(`${MUSIC_API}/music/pad/pause`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ channel_id: CHANNEL_ID, pad_slot }),
      });
      player.current.pause();
      setPlayingSlot(null);
      setNowPlaying(null);
      onNowPlaying?.(null);
      log(`[MUSIC] Paused ${pad_slot}`);
      return;
    }
    const res = await fetch(`${MUSIC_API}/music/pad/play`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ channel_id: CHANNEL_ID, pad_slot, track_id: trackId }),
    });
    const j = await res.json();
    if (!res.ok) {
      setBlockMsg(j.error || "Play blocked");
      log(`[MUSIC] Play blocked — ${j.error}`);
      return;
    }
    if (j.stream_url) {
      await player.current.play(j.stream_url, (vols[pad_slot] || 76) / 100, j.crossfade_sec || 3);
    }
    setPlayingSlot(pad_slot);
    setNowPlaying(j.overlay);
    onNowPlaying?.(j.overlay);
    log(`[MUSIC] Pad ${pad_slot} Playing via ${j.label || "Licensed"}`);
    await refresh();
  }

  const byProvider = (p: string) => playlists.filter((x) => x.provider === p).slice(0, 3);

  const padMap = Object.fromEntries(pads.map((p) => [p.pad_slot, p]));

  return (
    <div className="rounded-[20px] border border-[#a06bff]/35 bg-[#140b2a]/80 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-bold tracking-wider">
          <ListMusic size={16} className="text-[#a06bff]" /> MUSIC BANK{" "}
          <span className="text-[#a06bff]">v2</span>
        </h3>
        <span className="rounded-full bg-[#a06bff]/20 px-2 py-1 text-[10px] font-bold text-[#cdb2ff]">
          AUDIOMACK + CLEARED LIBRARY
        </span>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {(
          [
            ["audiomack", "Audiomack", "#ff7a1a"],
            ["cleared_library", "Cleared Library", "#9de64e"],
          ] as const
        ).map(([id, label, color]) => {
          const on = connected[id];
          const pid = id as LiveProvider;
          return (
            <div key={id} className="rounded-xl border border-white/10 bg-black/30 p-3">
              <button
                type="button"
                onClick={() => void (on ? setSelectedProvider(pid) : connect(pid))}
                className="flex w-full items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-bold text-black"
                style={{ background: on ? "#00ff9d" : color }}
              >
                {on ? (
                  <>
                    <CheckCircle2 size={16} /> {label} • CONNECTED
                  </>
                ) : (
                  <>
                    Connect {label}
                    {id === "audiomack" ? " (Login)" : " (Catalog)"}
                  </>
                )}
              </button>
              {on ? (
                <button
                  type="button"
                  onClick={() => setSelectedProvider(pid)}
                  className="mt-2 w-full rounded-lg bg-white/10 py-2 text-xs font-bold"
                >
                  Open {label} playlists
                </button>
              ) : null}
              {id === "cleared_library" && (
                <p className="mt-2 text-[10px] leading-snug text-white/45">
                  Ingest YT Audio Library MP3s via docs/cleared-library-catalog.json
                </p>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex gap-2 rounded-lg border border-[#ffd400]/30 bg-[#ffd400]/10 p-2.5">
        <ShieldAlert size={18} className="mt-0.5 shrink-0 text-[#ffd400]" />
        <div>
          <p className="text-[11px] leading-relaxed text-[#ffe98a]">
            <b>Personal iTunes / Spotify / YouTube Music BLOCKED</b> — private listening only.
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {["spotify", "itunes", "youtube_music"].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => void tryBlocked(s)}
                className="rounded-full border border-[#ff3b5c]/40 bg-[#ff3b5c]/15 px-2 py-1 text-[10px] font-bold text-[#ff8aa0]"
              >
                Try {s} → BLOCK
              </button>
            ))}
          </div>
          {blockMsg && (
            <p className="mt-2 flex items-start gap-1 text-[11px] text-[#ff8aa0]">
              <AlertTriangle size={12} className="mt-0.5" /> {blockMsg}
            </p>
          )}
        </div>
      </div>

      <div className="rounded-lg border border-white/10 bg-black/40 px-3 py-2.5">
        {nowPlaying ? (
          <p className="truncate text-xs font-bold text-[#00ff9d]">{nowPlaying}</p>
        ) : (
          <p className="text-xs text-white/50">No music playing — tap Play on a Music Pad.</p>
        )}
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <h4 className="text-xs font-bold tracking-wider text-white/70">MUSIC PADS M1–M6</h4>
          <span className="font-mono text-[10px] text-[#a06bff]">
            {playingSlot ? `PLAYING ${playingSlot}` : "6 PADS READY"}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
          {SLOTS.map((slot) => {
            const pad = padMap[slot];
            const playing = playingSlot === slot || pad?.is_playing;
            const provider = pad?.music_playlists?.provider || pad?.music_tracks?.provider;
            const isAudio = provider === "audiomack";
            return (
              <div
                key={slot}
                className="rounded-xl border border-[#a06bff]/40 bg-black/35 p-2.5"
                style={{
                  boxShadow: playing ? "0 0 22px rgba(160,107,255,.45)" : undefined,
                }}
              >
                <div className="flex items-start justify-between gap-1">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      isAudio ? "bg-[#ff7a1a] text-black" : "bg-[#00e5ff] text-black"
                    }`}
                  >
                    {isAudio ? "Audiomack" : provider === "cleared_library" ? "Cleared" : "Empty"}
                  </span>
                  <span className="rounded border border-white/15 bg-black/50 px-1.5 py-0.5 font-mono text-[10px]">
                    {slot}
                  </span>
                </div>
                <div className="mt-2 min-h-[34px] text-[13px] font-bold leading-tight">
                  {pad?.music_playlists?.name || "No playlist"}
                </div>
                <div className="truncate text-[11px] text-white/60">
                  ♪ {pad?.music_tracks?.title || "—"} — {pad?.music_tracks?.artist || ""}
                </div>
                <div className="mt-2 flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => void playPad(slot, pad?.music_tracks?.id)}
                    className={`flex flex-1 items-center justify-center gap-1 rounded-lg py-2 text-xs font-bold ${
                      playing ? "bg-[#a06bff] text-white" : "bg-white text-black"
                    }`}
                  >
                    {playing ? (
                      <>
                        <Pause size={13} /> Pause
                      </>
                    ) : (
                      <>
                        <Play size={13} /> Play
                      </>
                    )}
                  </button>
                </div>
                <label className="mt-2 flex items-center gap-1 text-[9px] text-white/45">
                  <Volume2 size={11} />
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={vols[slot]}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setVols((s) => ({ ...s, [slot]: v }));
                      if (playingSlot === slot) player.current.setVolume(v / 100);
                    }}
                    className="flex-1"
                  />
                  <span className="font-mono">{vols[slot]}</span>
                </label>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-xl border border-white/10 bg-black/25 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs font-bold tracking-wider">PLAYLIST LOADER</h4>
          <div className="flex gap-1.5">
            {(
              [
                ["audiomack", "Audiomack"],
                ["cleared_library", "Cleared Library"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSelectedProvider(id)}
                className={`rounded-full px-2.5 py-1.5 text-[11px] font-bold ${
                  selectedProvider === id ? "bg-[#00e5ff] text-black" : "bg-white/10"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {!selectedProvider && (
          <p className="mt-2 text-xs text-white/50">Connect a provider, then load a playlist to a pad.</p>
        )}
        {selectedProvider && (
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {byProvider(selectedProvider).map((pl) => {
              const tracks = (pl.music_playlist_items || [])
                .map((i) => i.music_tracks)
                .filter(Boolean) as Track[];
              return (
                <div key={pl.id} className="rounded-lg border border-white/10 bg-black/30 p-2.5">
                  <div className="flex items-center justify-between gap-1">
                    <b className="text-xs leading-tight">{pl.name}</b>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                        pl.provider === "audiomack"
                          ? "bg-[#ff7a1a] text-black"
                          : "bg-[#00e5ff] text-black"
                      }`}
                    >
                      {pl.provider === "audiomack" ? "Audiomack" : "Cleared"}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[10px] text-white/50">
                    {tracks.length || pl.track_count || 0} tracks • Licensed for LIVE
                  </div>
                  <ol className="mt-2 space-y-1 text-[11px] text-white/70">
                    {tracks.slice(0, 3).map((t) => (
                      <li key={t.id} className="truncate">
                        ♪ {t.title}{" "}
                        <span className="text-white/40">— {t.artist}</span>
                      </li>
                    ))}
                  </ol>
                  <label className="mt-2 block text-[10px] text-white/55">
                    Load to pad
                    <select
                      value={loadTargets[pl.id] || "M1"}
                      onChange={(e) =>
                        setLoadTargets((s) => ({ ...s, [pl.id]: e.target.value }))
                      }
                      className="mt-1 w-full rounded-lg border border-white/15 bg-black/50 px-2 py-1.5 text-xs"
                    >
                      {SLOTS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    onClick={() => void loadToPad(pl.id, loadTargets[pl.id] || "M1")}
                    className="mt-2 w-full rounded-lg bg-[#a06bff] py-2 text-xs font-bold text-white"
                  >
                    Load to Pad {loadTargets[pl.id] || "M1"}
                  </button>
                </div>
              );
            })}
          </div>
        )}
        {msg && <p className="mt-2 text-xs text-[#00ff9d]">{msg}</p>}
      </div>
    </div>
  );
}
