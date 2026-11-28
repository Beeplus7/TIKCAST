import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { AccessToken } from "npm:livekit-server-sdk@2.13.0";
import { EgressClient, StreamOutput, StreamProtocol, EncodingOptionsPreset } from "npm:livekit-server-sdk@2.13.0";
import { handleOptions, jsonResponse } from "../_shared/cors.ts";

const DEFAULT_CHANNEL = "00000000-0000-4000-8000-000000000001";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return handleOptions();
  if (req.method !== "POST") return jsonResponse({ error: "POST required" }, 405);

  try {
    const body = await req.json().catch(() => ({}));
    const channel_id = body.channel_id || DEFAULT_CHANNEL;
    const start_egress = body.start_egress !== false;
    const identity = body.identity || `host-${channel_id.slice(0, 8)}`;

    const apiKey = Deno.env.get("LIVEKIT_API_KEY");
    const apiSecret = Deno.env.get("LIVEKIT_API_SECRET");
    const livekitUrl = Deno.env.get("LIVEKIT_URL") || Deno.env.get("NEXT_PUBLIC_LIVEKIT_URL");
    const rtmpUrl = Deno.env.get("TIKTOK_RTMP_URL") || "";
    const streamKey = Deno.env.get("TIKTOK_STREAM_KEY") || "";

    if (!apiKey || !apiSecret || !livekitUrl) {
      return jsonResponse(
        {
          error: "LiveKit not configured. Set LIVEKIT_API_KEY, LIVEKIT_API_SECRET, LIVEKIT_URL on the function.",
          configured: false,
        },
        503
      );
    }

    const room = `tikcast-${channel_id}`;
    const at = new AccessToken(apiKey, apiSecret, {
      identity,
      ttl: "6h",
    });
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

    let egress_id: string | undefined;
    if (start_egress && rtmpUrl && streamKey && !rtmpUrl.includes("...")) {
      try {
        const egress = new EgressClient(livekitUrl, apiKey, apiSecret);
        const stream = new StreamOutput({
          protocol: StreamProtocol.RTMP,
          urls: [`${rtmpUrl.replace(/\/$/, "")}/${streamKey}`],
        });
        const info = await egress.startRoomCompositeEgress(
          room,
          { stream },
          { layout: "speaker", encodingOptions: EncodingOptionsPreset.H264_1080P_30, audioOnly: false }
        );
        egress_id = info.egressId;
      } catch (e) {
        // Token still valid even if egress fails (e.g. room empty until publish)
        console.error("egress start:", e);
      }
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (supabaseUrl && serviceKey) {
      const supabase = createClient(supabaseUrl, serviceKey);
      await supabase.from("web_obs_sessions").insert({
        channel_id,
        mode: body.mode || "web",
        status: "live",
        whip_url,
        room_name: room,
        egress_id: egress_id || null,
        started_at: new Date().toISOString(),
      });
    }

    return jsonResponse({
      token,
      url: livekitUrl,
      room,
      whip_url,
      egress_id: egress_id || null,
      configured: true,
    });
  } catch (e) {
    return jsonResponse({ error: String(e) }, 500);
  }
});
