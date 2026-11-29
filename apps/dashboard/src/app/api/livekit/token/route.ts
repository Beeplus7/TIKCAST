import { NextRequest, NextResponse } from "next/server";
import { getStreamDestination, isRtmpReady } from "@/lib/stream-destination-server";

const DEFAULT_CHANNEL = "00000000-0000-4000-8000-000000000001";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const channel_id = body.channel_id || process.env.NEXT_PUBLIC_CHANNEL_ID || DEFAULT_CHANNEL;
    const start_egress = body.start_egress !== false;

    const apiKey = process.env.LIVEKIT_API_KEY;
    const apiSecret = process.env.LIVEKIT_API_SECRET;
    const livekitUrl = process.env.LIVEKIT_URL || process.env.NEXT_PUBLIC_LIVEKIT_URL;

    // Prefer Supabase edge function when local LiveKit keys are absent
    const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (sbUrl && anon && (!apiKey || !apiSecret || !livekitUrl)) {
      try {
        const r = await fetch(`${sbUrl}/functions/v1/get-livekit-token`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            Authorization: `Bearer ${anon}`,
          },
          body: JSON.stringify({ channel_id, start_egress, mode: body.mode || "web" }),
        });
        const data = await r.json().catch(() => ({}));
        if (r.ok && data.token && data.url) {
          return NextResponse.json(data);
        }
      } catch {
        /* fall through */
      }
    }

    if (!apiKey || !apiSecret || !livekitUrl) {
      return NextResponse.json(
        {
          error:
            "LiveKit not configured. Set LIVEKIT_API_KEY, LIVEKIT_API_SECRET, LIVEKIT_URL on the dashboard (or deploy get-livekit-token + secrets).",
          configured: false,
          livekit_url: livekitUrl || null,
        },
        { status: 503 }
      );
    }

    const { AccessToken, EgressClient, StreamOutput, StreamProtocol, EncodingOptionsPreset } =
      await import("livekit-server-sdk");

    const room = `tikcast-${channel_id}`;
    const identity = body.identity || `host-${String(channel_id).slice(0, 8)}`;
    const at = new AccessToken(apiKey, apiSecret, { identity, ttl: "6h" });
    at.addGrant({
      roomJoin: true,
      room,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    });
    const token = await at.toJwt();
    const host = livekitUrl.replace(/^wss:/, "https:").replace(/^ws:/, "http:").replace(/\/$/, "");
    const whip_url = `${host}/whip/${token}`;

    let egress_id: string | null = null;
    const dest = await getStreamDestination(channel_id);
    const rtmpUrl = dest.rtmp_url || "";
    const streamKey = dest.stream_key || "";
    if (start_egress && isRtmpReady(rtmpUrl, streamKey)) {
      try {
        const egress = new EgressClient(livekitUrl, apiKey, apiSecret);
        const info = await egress.startRoomCompositeEgress(
          room,
          {
            stream: new StreamOutput({
              protocol: StreamProtocol.RTMP,
              urls: [`${rtmpUrl.replace(/\/$/, "")}/${streamKey}`],
            }),
          },
          { layout: "speaker", encodingOptions: EncodingOptionsPreset.H264_1080P_30 }
        );
        egress_id = info.egressId;
      } catch (e) {
        console.error("egress", e);
      }
    }

    // Best-effort session row
    try {
      const { createClient } = await import("@supabase/supabase-js");
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
      const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (url && key) {
        const sb = createClient(url, key);
        await sb.from("web_obs_sessions").insert({
          channel_id,
          mode: body.mode || "web",
          status: "live",
          whip_url,
          room_name: room,
          egress_id,
          started_at: new Date().toISOString(),
        });
      }
    } catch {
      /* optional */
    }

    return NextResponse.json({
      token,
      url: livekitUrl,
      room,
      whip_url,
      egress_id,
      configured: true,
    });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
