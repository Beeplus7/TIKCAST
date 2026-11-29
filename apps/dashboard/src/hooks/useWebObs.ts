"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CanvasCompositor } from "@/lib/web-obs/compositor";
import { AudioMixer } from "@/lib/web-obs/audio-mixer";
import { WebObsPublisher, startWebStudio, type LiveKitCreds } from "@/lib/web-obs/publisher";
import type { BroadcastProfile, OverlayState, SceneName, StudioMode } from "@/lib/web-obs/types";
import { BROADCAST_PROFILES } from "@/lib/web-obs/types";
import { CHANNEL_ID, isSupabaseConfigured, supabase } from "@/lib/supabase";

export function useWebObs(previewCanvas: HTMLCanvasElement | null) {
  const compositor = useRef<CanvasCompositor | null>(null);
  const mixer = useRef<AudioMixer | null>(null);
  const publisher = useRef<WebObsPublisher | null>(null);
  const camStream = useRef<MediaStream | null>(null);
  const screenStream = useRef<MediaStream | null>(null);

  const [mode, setMode] = useState<StudioMode>("web");
  const [cameraOn, setCameraOn] = useState(false);
  const [screenOn, setScreenOn] = useState(false);
  const [live, setLive] = useState(false);
  const [scene, setScene] = useState<SceneName>("full");
  const [levels, setLevels] = useState({ mic: 0, music: 0, video: 0, master: 0 });
  const [creds, setCreds] = useState<LiveKitCreds | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [broadcastProfile, setBroadcastProfileState] = useState<BroadcastProfile>("studio_full");

  const pushLog = useCallback((msg: string) => {
    setLogs((p) => [...p.slice(-40), `[${new Date().toLocaleTimeString()}] ${msg}`]);
  }, []);

  useEffect(() => {
    if (!previewCanvas) return;
    const c = new CanvasCompositor(previewCanvas);
    c.start();
    compositor.current = c;
    return () => {
      c.stop();
      compositor.current = null;
    };
  }, [previewCanvas]);

  useEffect(() => {
    const id = setInterval(() => {
      if (mixer.current) setLevels(mixer.current.getLevels());
    }, 200);
    return () => clearInterval(id);
  }, []);

  const applyLayout = useCallback(
    (name: SceneName | string) => {
      compositor.current?.applyLayout(name);
      const next = (compositor.current?.scene || name) as SceneName;
      setScene(next);
      pushLog(`Scene → ${next}`);
    },
    [pushLog]
  );

  const setWallpaper = useCallback(
    (w: { id: string; name: string; css: string }) => {
      compositor.current?.setWallpaper(w);
      pushLog(`Wallpaper → ${w.name}`);
    },
    [pushLog]
  );

  const setBroadcastProfile = useCallback(
    (profile: BroadcastProfile) => {
      setBroadcastProfileState(profile);
      compositor.current?.setBroadcastProfile(profile);
      if (profile === "dj_audio" || profile === "audio_cam") {
        compositor.current?.applyLayout("dj");
        setScene("dj");
      } else if (profile === "image_wall") {
        compositor.current?.applyLayout("imagewall");
        setScene("imagewall");
      }
      const meta = BROADCAST_PROFILES.find((p) => p.id === profile);
      pushLog(`Broadcast profile → ${meta?.label || profile}`);
    },
    [pushLog]
  );

  const uploadWallpaperImage = useCallback(
    (file: File) => {
      const url = URL.createObjectURL(file);
      compositor.current?.setWallpaperImageFromUrl(url);
      if (broadcastProfile !== "image_wall") setBroadcastProfile("image_wall");
      else compositor.current?.setBroadcastProfile("image_wall");
      pushLog(`Image wall → ${file.name}`);
    },
    [pushLog, broadcastProfile, setBroadcastProfile]
  );

  const setOverlay = useCallback((partial: Partial<OverlayState>) => {
    compositor.current?.setOverlay(partial);
  }, []);

  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1080 }, height: { ideal: 1920 }, facingMode: "user" },
        audio: true,
      });
      camStream.current?.getTracks().forEach((t) => t.stop());
      camStream.current = stream;
      if (!mixer.current) mixer.current = new AudioMixer();
      await mixer.current.resume();
      mixer.current.attachMic(stream);
      compositor.current?.setCamera(stream);
      setCameraOn(true);
      pushLog("Camera Connected");
      setError("");
    } catch (e) {
      setError(String(e));
      pushLog(`Camera error: ${e}`);
    }
  }, [pushLog]);

  const stopCamera = useCallback(() => {
    camStream.current?.getTracks().forEach((t) => t.stop());
    camStream.current = null;
    compositor.current?.setCamera(null);
    setCameraOn(false);
    pushLog("Camera OFF");
  }, [pushLog]);

  const toggleScreen = useCallback(async () => {
    if (screenOn) {
      screenStream.current?.getTracks().forEach((t) => t.stop());
      screenStream.current = null;
      compositor.current?.setScreen(null);
      setScreenOn(false);
      pushLog("Screen share stopped");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      screenStream.current = stream;
      compositor.current?.setScreen(stream);
      mixer.current?.attachVideoAudio(stream);
      setScreenOn(true);
      pushLog("Screen share started");
      stream.getVideoTracks()[0]?.addEventListener("ended", () => {
        compositor.current?.setScreen(null);
        setScreenOn(false);
        pushLog("Screen share ended");
      });
    } catch (e) {
      pushLog(`Screen error: ${e}`);
    }
  }, [screenOn, pushLog]);

  const setGains = useCallback((mic: number, music: number, video: number) => {
    mixer.current?.setMic(mic / 100);
    mixer.current?.setMusic(music / 100);
    mixer.current?.setVideo(video / 100);
  }, []);

  const goLive = useCallback(async () => {
    if (live) {
      await publisher.current?.disconnect(pushLog);
      publisher.current = null;
      setLive(false);
      compositor.current?.setOverlay({ live: false });
      if (isSupabaseConfigured && supabase) {
        await supabase
          .from("web_obs_sessions")
          .update({ status: "idle", ended_at: new Date().toISOString() })
          .eq("channel_id", CHANNEL_ID)
          .eq("status", "live");
      }
      pushLog("Broadcast stopped");
      return;
    }

    if (!compositor.current) {
      setError("Compositor not ready");
      return;
    }
    const profileMeta = BROADCAST_PROFILES.find((p) => p.id === broadcastProfile);
    if (profileMeta?.needsCam && !cameraOn) await startCamera();
    if (broadcastProfile === "dj_audio") {
      compositor.current.applyLayout("dj");
      compositor.current.setBroadcastProfile("dj_audio");
      setScene("dj");
    } else if (broadcastProfile === "audio_cam") {
      compositor.current.applyLayout("dj");
      compositor.current.setBroadcastProfile("audio_cam");
      setScene("dj");
    } else if (broadcastProfile === "image_wall") {
      compositor.current.applyLayout("imagewall");
      compositor.current.setBroadcastProfile("image_wall");
      setScene("imagewall");
    } else {
      compositor.current.setBroadcastProfile("studio_full");
    }

    try {
      if (!mixer.current) mixer.current = new AudioMixer();
      await mixer.current.resume();
      compositor.current.setOverlay({ live: true });
      const canvasStream = compositor.current.captureStream(30);
      const audioStream = mixer.current?.stream || null;
      pushLog("GO LIVE — connecting LiveKit…");
      const result = await startWebStudio({
        channelId: CHANNEL_ID,
        canvasStream,
        audioStream,
        onLog: pushLog,
      });
      publisher.current = result.publisher;
      setCreds(result.creds);
      setLive(true);
      pushLog("● ON AIR — Web OBS via LiveKit");
      setError("");
    } catch (e) {
      compositor.current?.setOverlay({ live: false });
      setError(String(e));
      pushLog(`GO LIVE failed: ${e}`);
      // Preview-only fallback session
      if (isSupabaseConfigured && supabase) {
        await supabase.from("web_obs_sessions").insert({
          channel_id: CHANNEL_ID,
          mode: "web",
          status: "error",
          error_message: String(e),
          started_at: new Date().toISOString(),
        });
      }
    }
  }, [live, cameraOn, startCamera, pushLog, broadcastProfile]);

  const resolveMode = useCallback(
    (obsConnected: boolean): StudioMode => {
      if (mode === "auto") return obsConnected ? "desktop" : "web";
      return mode;
    },
    [mode]
  );

  return {
    mode,
    setMode,
    resolveMode,
    cameraOn,
    screenOn,
    live,
    scene,
    levels,
    logs,
    error,
    creds,
    applyLayout,
    setWallpaper,
    setOverlay,
    startCamera,
    stopCamera,
    toggleScreen,
    setGains,
    goLive,
    broadcastProfile,
    setBroadcastProfile,
    uploadWallpaperImage,
    pushLog,
    compositor,
  };
}
