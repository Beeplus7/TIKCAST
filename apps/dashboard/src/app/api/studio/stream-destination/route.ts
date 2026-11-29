import { NextRequest, NextResponse } from "next/server";
import {
  channelIdFromEnv,
  getStreamDestination,
  upsertStreamDestination,
} from "@/lib/stream-destination-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function adminHeadersOk(req: NextRequest): boolean {
  const secret = process.env.STUDIO_SETTINGS_SECRET;
  if (!secret) return true;
  return req.headers.get("x-studio-settings-secret") === secret;
}

export async function GET(req: NextRequest) {
  try {
    const channel_id =
      req.nextUrl.searchParams.get("channel_id") || channelIdFromEnv();
    const dest = await getStreamDestination(channel_id);
    return NextResponse.json({
      channel_id,
      platform: dest.platform,
      rtmp_url: dest.rtmp_url,
      stream_key_configured: dest.stream_key_configured,
      source: dest.source,
      updated_at: dest.updated_at,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    if (!adminHeadersOk(req)) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
    const body = await req.json().catch(() => ({}));
    const channel_id = body.channel_id || channelIdFromEnv();
    const rtmp_url = String(body.rtmp_url || "").trim();
    let stream_key = String(body.stream_key || "").trim();
    if (!rtmp_url || !/^rtmps?:\/\//i.test(rtmp_url)) {
      return NextResponse.json(
        { error: "Valid TikTok RTMP URL required (rtmp:// or rtmps://)" },
        { status: 400 }
      );
    }
    if (!stream_key || stream_key.length < 8) {
      const existing = await getStreamDestination(channel_id);
      if (existing.stream_key && existing.stream_key.length >= 8) {
        stream_key = existing.stream_key;
      } else {
        return NextResponse.json(
          { error: "Stream key required (paste from TikTok LIVE center)" },
          { status: 400 }
        );
      }
    }
    await upsertStreamDestination(channel_id, rtmp_url, stream_key);
    return NextResponse.json({
      ok: true,
      channel_id,
      rtmp_url,
      stream_key_configured: true,
      source: "database",
    });
  } catch (e) {
    const msg =
      e instanceof Error
        ? e.message
        : e && typeof e === "object" && "message" in e
          ? String((e as { message: string }).message)
          : "Save failed — check SUPABASE_SERVICE_ROLE_KEY on the dashboard server";
    const missing = /does not exist|schema cache|PGRST205/i.test(msg);
    const noService = /service role not configured/i.test(msg);
    return NextResponse.json(
      {
        error: noService
          ? "Server missing SUPABASE_SERVICE_ROLE_KEY — redeploy or add to apps/dashboard/.env.production.local"
          : missing
            ? "Database table missing — saving via channel fallback failed; contact ops"
            : msg,
      },
      { status: noService ? 503 : missing ? 503 : 500 }
    );
  }
}