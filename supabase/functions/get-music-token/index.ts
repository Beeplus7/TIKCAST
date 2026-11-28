import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { handleOptions, jsonResponse } from "../_shared/cors.ts";

const DEFAULT_CHANNEL = "00000000-0000-4000-8000-000000000001";

async function hmacHex(secret: string, payload: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return handleOptions();
  if (req.method !== "POST") return jsonResponse({ error: "POST required" }, 405);

  try {
    const body = await req.json().catch(() => ({}));
    const channel_id = body.channel_id || DEFAULT_CHANNEL;
    const provider = String(body.provider || "").toLowerCase();
    const track_id = body.track_id;

    if (["spotify", "itunes", "apple_music", "youtube_music"].includes(provider)) {
      return jsonResponse(
        {
          error:
            "Personal streaming is for private listening only. Use Audiomack or Cleared Library for LIVE.",
          allowed: false,
        },
        403
      );
    }

    const url = Deno.env.get("SUPABASE_URL")!;
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const secret =
      Deno.env.get("MUSIC_ENCRYPTION_KEY") || Deno.env.get("MUSIC_TOKEN_SECRET") || "change-me";
    const supabase = createClient(url, key);

    let q = supabase
      .from("music_tracks")
      .select("id, title, artist, stream_url, file_url, provider, is_cleared_for_live")
      .eq("channel_id", channel_id)
      .eq("is_cleared_for_live", true);

    if (track_id) q = q.eq("id", track_id);
    else if (provider) q = q.eq("provider", provider);

    const { data: track, error } = await q.limit(1).maybeSingle();
    if (error) throw error;
    if (!track) return jsonResponse({ error: "No cleared track" }, 404);

    const stream = track.stream_url || track.file_url;
    if (!stream) return jsonResponse({ error: "No CDN stream_url" }, 400);

    const ttl = 300;
    const exp = Math.floor(Date.now() / 1000) + ttl;
    const payload = `${track.id}.${exp}`;
    const sig = await hmacHex(secret, payload);

    return jsonResponse({
      stream_url: stream,
      signed: `${payload}.${sig}`,
      expires_in: ttl,
      track: {
        id: track.id,
        title: track.title,
        artist: track.artist,
        provider: track.provider,
      },
      note: "CDN URL only — provider OAuth tokens are never returned to the client",
    });
  } catch (e) {
    return jsonResponse({ error: String(e) }, 500);
  }
});
