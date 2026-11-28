export type SceneName =
  | "full"
  | "split"
  | "reaction"
  | "news"
  | "shopping"
  | "gaming"
  | "dj"
  | "movie"
  | "brb";

export type StudioMode = "web" | "desktop" | "auto";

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
};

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
