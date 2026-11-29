"use client";

import { useCallback, useEffect, useState } from "react";
import { Radio, Save, Shield, X } from "lucide-react";
import { CHANNEL_ID } from "@/lib/supabase";
import { obsApiBase } from "@/lib/obs-api";

type Props = {
  open: boolean;
  onClose: () => void;
  onSaved?: () => void;
  onLog?: (msg: string) => void;
};

export function StudioStreamSettings({ open, onClose, onSaved, onLog }: Props) {
  const [rtmpUrl, setRtmpUrl] = useState("");
  const [streamKey, setStreamKey] = useState("");
  const [keyConfigured, setKeyConfigured] = useState(false);
  const [source, setSource] = useState<string>("none");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState("");

  const load = useCallback(async () => {
    setErr(null);
    try {
      const r = await fetch(
        `/api/studio/stream-destination?channel_id=${encodeURIComponent(CHANNEL_ID)}`
      );
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "Could not load stream settings");
      setRtmpUrl(j.rtmp_url || "");
      setKeyConfigured(Boolean(j.stream_key_configured));
      setSource(j.source || "none");
      setStreamKey("");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Load failed");
    }
  }, []);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  async function save() {
    setBusy(true);
    setErr(null);
    setOkMsg("");
    try {
      const body: Record<string, string> = {
        channel_id: CHANNEL_ID,
        rtmp_url: rtmpUrl,
      };
      if (streamKey.trim()) body.stream_key = streamKey.trim();
      else if (!keyConfigured) {
        throw new Error("Paste your TikTok stream key");
      }
      const headers: Record<string, string> = { "content-type": "application/json" };
      const adminSecret = process.env.NEXT_PUBLIC_STUDIO_SETTINGS_SECRET;
      if (adminSecret) headers["x-studio-settings-secret"] = adminSecret;
      const r = await fetch("/api/studio/stream-destination", {
        method: "PUT",
        headers,
        body: JSON.stringify(body),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "Save failed");
      setOkMsg("TikTok RTMP saved for this channel — engines pick it up immediately.");
      setKeyConfigured(true);
      setSource("database");
      setStreamKey("");
      onLog?.("[SETTINGS] TikTok RTMP saved (encrypted in Supabase)");
      onSaved?.();
      const probe = await fetch(
        `${obsApiBase()}/stream/config?channel_id=${encodeURIComponent(CHANNEL_ID)}`
      );
      const pj = await probe.json().catch(() => ({}));
      if (pj.rtmpConfigured) {
        onLog?.("[SETTINGS] RTMP chip → READY");
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/70">
      <div
        className="w-full max-w-lg rounded-2xl border border-[#ff2d78]/35 bg-[#0d0a14] shadow-2xl"
        role="dialog"
        aria-labelledby="stream-settings-title"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div className="flex items-center gap-2">
            <Radio size={18} className="text-[#ff2d78]" />
            <h2 id="stream-settings-title" className="font-display text-sm tracking-wide">
              Studio settings · TikTok LIVE
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 hover:bg-white/10"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-4 space-y-4 text-sm">
          <p className="text-white/60 text-[12px] leading-relaxed">
            Enterprise channels store RTMP credentials in Supabase (encrypted). No VPS SSH
            required. Paste from TikTok → LIVE center / Cast on PC / OBS.
          </p>

          <div>
            <label className="text-[11px] font-bold tracking-widest text-white/50">
              RTMP SERVER URL
            </label>
            <input
              className="mt-1.5 w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2.5 font-mono text-[12px]"
              placeholder="rtmp://…"
              value={rtmpUrl}
              onChange={(e) => setRtmpUrl(e.target.value)}
              autoComplete="off"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold tracking-widest text-white/50">
              STREAM KEY {keyConfigured ? "(leave blank to keep existing)" : ""}
            </label>
            <input
              type="password"
              className="mt-1.5 w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2.5 font-mono text-[12px]"
              placeholder={keyConfigured ? "••••••••  re-enter to update" : "Paste stream key"}
              value={streamKey}
              onChange={(e) => setStreamKey(e.target.value)}
              autoComplete="new-password"
            />
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-[#ffd400]/30 bg-[#ffd400]/10 p-2.5 text-[11px] text-[#ffe98a]">
            <Shield size={16} className="shrink-0 mt-0.5" />
            <span>
              Keys are encrypted at rest. Source: <b>{source}</b>. Set{" "}
              <code className="text-[#22e6ff]">STUDIO_SETTINGS_SECRET</code> on the server to
              require admin header for saves.
            </span>
          </div>

          {err && (
            <p className="text-[12px] text-[#ff6b8a] font-medium" role="alert">
              {err}
            </p>
          )}
          {okMsg && (
            <p className="text-[12px] text-[#2eff8f] font-medium" role="status">
              {okMsg}
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-2 border-t border-white/10 px-4 py-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => void save()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#ff2d78] px-4 py-2.5 text-[12px] font-bold text-black disabled:opacity-50"
          >
            <Save size={14} /> {busy ? "Saving…" : "Save TikTok RTMP"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/15 px-4 py-2.5 text-[12px] font-bold text-white/70"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}