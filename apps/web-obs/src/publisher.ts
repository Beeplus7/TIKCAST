import {
  Room,
  RoomEvent,
  Track,
  LocalVideoTrack,
  LocalAudioTrack,
  createLocalVideoTrack,
  createLocalAudioTrack,
} from "livekit-client";

export type LiveKitCreds = {
  token: string;
  url: string;
  room: string;
  whipUrl?: string;
  egressId?: string;
};

export type PublishResult = {
  room: Room;
  videoTrack: LocalVideoTrack;
  audioTrack: LocalAudioTrack | null;
};

/**
 * canvas.captureStream(30) + audio MediaStream → LiveKit Room → publish.
 * Egress to TikTok RTMP is started server-side via get-livekit-token / egress API.
 */
export class WebObsPublisher {
  room: Room | null = null;
  private videoTrack: LocalVideoTrack | null = null;
  private audioTrack: LocalAudioTrack | null = null;

  async connectAndPublish(
    creds: LiveKitCreds,
    canvasStream: MediaStream,
    audioStream: MediaStream | null,
    onLog?: (msg: string) => void
  ): Promise<PublishResult> {
    const log = onLog || (() => undefined);
    const room = new Room({
      adaptiveStream: true,
      dynacast: true,
    });
    this.room = room;

    room.on(RoomEvent.Disconnected, () => log("LiveKit disconnected"));
    room.on(RoomEvent.Reconnecting, () => log("LiveKit reconnecting…"));
    room.on(RoomEvent.Reconnected, () => log("LiveKit reconnected"));

    log(`Connecting LiveKit room ${creds.room}…`);
    await room.connect(creds.url, creds.token);
    log("LiveKit connected");

    const videoMedia = canvasStream.getVideoTracks()[0];
    if (!videoMedia) throw new Error("No canvas video track");

    const videoTrack = new LocalVideoTrack(videoMedia, undefined, true);
    this.videoTrack = videoTrack;
    await room.localParticipant.publishTrack(videoTrack, {
      name: "web-obs-canvas",
      source: Track.Source.Camera,
      simulcast: false,
      videoCodec: "h264",
    });
    log("Canvas published @30fps");

    let audioTrack: LocalAudioTrack | null = null;
    const audioMedia = audioStream?.getAudioTracks()[0];
    if (audioMedia) {
      audioTrack = new LocalAudioTrack(audioMedia, undefined, true);
      this.audioTrack = audioTrack;
      await room.localParticipant.publishTrack(audioTrack, {
        name: "web-obs-mix",
        source: Track.Source.Microphone,
      });
      log("Audio mix published");
    }

    return { room, videoTrack, audioTrack };
  }

  /** Fallback helper when only getUserMedia tracks are available (no canvas yet). */
  async publishCameraMic(creds: LiveKitCreds) {
    const room = new Room();
    await room.connect(creds.url, creds.token);
    const cam = await createLocalVideoTrack({ resolution: { width: 1080, height: 1920 } });
    const mic = await createLocalAudioTrack();
    await room.localParticipant.publishTrack(cam);
    await room.localParticipant.publishTrack(mic);
    this.room = room;
    this.videoTrack = cam;
    this.audioTrack = mic;
    return { room, videoTrack: cam, audioTrack: mic };
  }

  async disconnect(onLog?: (msg: string) => void) {
    const log = onLog || (() => undefined);
    try {
      this.videoTrack?.stop();
      this.audioTrack?.stop();
      await this.room?.disconnect();
      log("Publisher stopped");
    } finally {
      this.room = null;
      this.videoTrack = null;
      this.audioTrack = null;
    }
  }
}

export async function fetchLiveKitToken(channelId: string, startEgress = true): Promise<LiveKitCreds> {
  const endpoints = [
    "/api/livekit/token",
    `${process.env.NEXT_PUBLIC_SUPABASE_URL || ""}/functions/v1/get-livekit-token`,
  ].filter(Boolean);

  let lastErr = "token endpoints unreachable";
  for (const url of endpoints) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(url.includes("functions/v1")
            ? { Authorization: `Bearer ${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ""}` }
            : {}),
        },
        body: JSON.stringify({ channel_id: channelId, start_egress: startEgress }),
      });
      const data = await res.json();
      if (!res.ok) {
        lastErr = data.error || `HTTP ${res.status}`;
        continue;
      }
      if (!data.token || !data.url) {
        lastErr = data.error || "missing token/url";
        continue;
      }
      return {
        token: data.token,
        url: data.url,
        room: data.room || `tikcast-${channelId}`,
        whipUrl: data.whip_url,
        egressId: data.egress_id,
      };
    } catch (e) {
      lastErr = String(e);
    }
  }
  throw new Error(lastErr);
}

export async function startWebStudio(opts: {
  channelId: string;
  canvasStream: MediaStream;
  audioStream: MediaStream | null;
  onLog?: (msg: string) => void;
}): Promise<{ publisher: WebObsPublisher; creds: LiveKitCreds }> {
  const creds = await fetchLiveKitToken(opts.channelId, true);
  opts.onLog?.(`WHIP/LiveKit URL: ${creds.whipUrl || creds.url}`);
  const publisher = new WebObsPublisher();
  await publisher.connectAndPublish(creds, opts.canvasStream, opts.audioStream, opts.onLog);
  opts.onLog?.("Egress to TikTok RTMP requested");
  return { publisher, creds };
}
