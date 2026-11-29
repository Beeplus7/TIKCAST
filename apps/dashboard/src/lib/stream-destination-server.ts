import crypto from "crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const DEFAULT_CHANNEL = "00000000-0000-4000-8000-000000000001";

function settingsKey(): Buffer {
  const secret =
    process.env.STREAM_SETTINGS_KEY ||
    process.env.MUSIC_ENCRYPTION_KEY ||
    process.env.MUSIC_TOKEN_SECRET ||
    "tikcast-music-dev-secret-change-me";
  return crypto.createHash("sha256").update(secret).digest();
}

export function encryptStreamKey(plain: string): string {
  const key = settingsKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([cipher.update(String(plain), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]).toString("base64");
}

export function decryptStreamKey(blob: string): string | null {
  try {
    const buf = Buffer.from(String(blob), "base64");
    const iv = buf.subarray(0, 12);
    const tag = buf.subarray(12, 28);
    const data = buf.subarray(28);
    const key = settingsKey();
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

export function serviceSupabase(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

export function channelIdFromEnv(): string {
  return process.env.CHANNEL_ID || process.env.NEXT_PUBLIC_CHANNEL_ID || DEFAULT_CHANNEL;
}

export type StreamDestinationView = {
  platform: string;
  rtmp_url: string;
  stream_key_configured: boolean;
  source: "database" | "env" | "none";
  updated_at: string | null;
};

export async function getStreamDestination(
  channelId: string
): Promise<StreamDestinationView & { stream_key?: string }> {
  const envUrl = process.env.TIKTOK_RTMP_URL || "";
  const envKey = process.env.TIKTOK_STREAM_KEY || "";
  const sb = serviceSupabase();
  if (sb) {
    const { data, error } = await sb
      .from("channel_stream_destinations")
      .select("rtmp_url, stream_key_encrypted, updated_at")
      .eq("channel_id", channelId)
      .eq("platform", "tiktok")
      .maybeSingle();
    if (!error && data?.rtmp_url && data.stream_key_encrypted) {
      const stream_key = decryptStreamKey(data.stream_key_encrypted);
      if (stream_key) {
        return {
          platform: "tiktok",
          rtmp_url: data.rtmp_url,
          stream_key_configured: true,
          stream_key,
          source: "database",
          updated_at: data.updated_at,
        };
      }
    }
    if (error && /schema cache|does not exist/i.test(error.message)) {
      /* table not migrated yet */
    }
  }
  const envOk =
    Boolean(envUrl) &&
    Boolean(envKey) &&
    !/^\s*rtmp:\/\/\.\.\.\s*$/i.test(envUrl) &&
    !/YOUR_|changeme|TODO|xxx|\.\.\./i.test(envKey);
  if (envOk) {
    return {
      platform: "tiktok",
      rtmp_url: envUrl,
      stream_key_configured: true,
      stream_key: envKey,
      source: "env",
      updated_at: null,
    };
  }
  return {
    platform: "tiktok",
    rtmp_url: "",
    stream_key_configured: false,
    source: "none",
    updated_at: null,
  };
}

export async function upsertStreamDestination(
  channelId: string,
  rtmp_url: string,
  stream_key: string
) {
  const sb = serviceSupabase();
  if (!sb) throw new Error("Supabase service role not configured on server");
  const row = {
    channel_id: channelId,
    platform: "tiktok",
    rtmp_url: String(rtmp_url).trim(),
    stream_key_encrypted: encryptStreamKey(String(stream_key).trim()),
    updated_at: new Date().toISOString(),
  };
  const { error } = await sb
    .from("channel_stream_destinations")
    .upsert(row, { onConflict: "channel_id,platform" });
  if (error) throw error;
}

export function isRtmpReady(rtmpUrl: string, streamKey: string): boolean {
  return (
    Boolean(rtmpUrl) &&
    Boolean(streamKey) &&
    !/^\s*rtmp:\/\/\.\.\.\s*$/i.test(rtmpUrl) &&
    !/YOUR_|changeme|TODO|xxx|\.\.\./i.test(streamKey)
  );
}