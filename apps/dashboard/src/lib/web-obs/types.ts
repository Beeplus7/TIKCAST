export type SceneName =
  | "full"
  | "split"
  | "reaction"
  | "news"
  | "shopping"
  | "gaming"
  | "dj"
  | "movie"
  | "brb"
  | "imagewall";

/** Output program when going live — maps to compositor + audio requirements */
export type BroadcastProfile =
  | "studio_full"
  | "dj_audio"
  | "audio_cam"
  | "image_wall";

export type StudioMode = "web" | "desktop" | "auto";

export type SceneMeta = {
  id: SceneName;
  label: string;
  hint: string;
  category: "camera" | "talk" | "commerce" | "music" | "utility";
};

export type OverlayState = {
  shopVisible: boolean;
  productTitle: string;
  productPrice: string;
  productTag: string;
  productColor: string;
  nowPlaying: string;
  lowerThirdTitle: string;
  lowerThirdSub: string;
  viewers: number;
  live: boolean;
};

export const SCENE_LABEL_TO_ID: Record<string, SceneName> = {
  "Full Cam": "full",
  Split: "split",
  "Split Screen": "split",
  Reaction: "reaction",
  "News Desk": "news",
  Shopping: "shopping",
  Gaming: "gaming",
  "DJ Radio": "dj",
  "Movie Mode": "movie",
  Movie: "movie",
  BRB: "brb",
  "Image Wall": "imagewall",
};

export const WEB_OBS_SCENES: SceneMeta[] = [
  { id: "full", label: "Full Cam", hint: "Solo host · face-forward", category: "camera" },
  { id: "split", label: "Split", hint: "Two-up co-host", category: "talk" },
  { id: "reaction", label: "Reaction", hint: "Clip + face cam", category: "talk" },
  { id: "news", label: "News Desk", hint: "Headlines · lower thirds", category: "talk" },
  { id: "shopping", label: "Shopping", hint: "Product spotlight", category: "commerce" },
  { id: "gaming", label: "Gaming", hint: "Gameplay + PiP", category: "camera" },
  { id: "dj", label: "DJ Radio", hint: "Music · waveform", category: "music" },
  { id: "movie", label: "Movie", hint: "Letterbox feature", category: "utility" },
  { id: "brb", label: "BRB", hint: "Hold screen", category: "utility" },
  { id: "imagewall", label: "Image Wall", hint: "Full-bleed background", category: "utility" },
];

export const BROADCAST_PROFILES: {
  id: BroadcastProfile;
  label: string;
  short: string;
  desc: string;
  needsCam: boolean;
}[] = [
  {
    id: "studio_full",
    label: "Studio (video)",
    short: "Full studio",
    desc: "Scene layout + camera for standard LIVE",
    needsCam: true,
  },
  {
    id: "dj_audio",
    label: "DJ · audio only",
    short: "DJ audio",
    desc: "Music show graphics — mic + music, no camera required",
    needsCam: false,
  },
  {
    id: "audio_cam",
    label: "Audio + camera",
    short: "Audio + cam",
    desc: "Small face cam over DJ / talk visuals",
    needsCam: true,
  },
  {
    id: "image_wall",
    label: "Image wall",
    short: "Image wall",
    desc: "Your upload or preset as full-screen background",
    needsCam: false,
  },
];

export const DEFAULT_OVERLAY: OverlayState = {
  shopVisible: true,
  productTitle: "Glow Serum — 30ml",
  productPrice: "$24.00",
  productTag: "BESTSELLER",
  productColor: "#ff2a3c",
  nowPlaying: "Neon Nights — Sunset Drive",
  lowerThirdTitle: "@tikcast.live",
  lowerThirdSub: "FOLLOW FOR DAILY LIVES",
  viewers: 0,
  live: false,
};
