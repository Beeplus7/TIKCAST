import type { BroadcastProfile, OverlayState, SceneName } from "./types";
import { DEFAULT_OVERLAY } from "./types";

export type WallpaperStyle = { id: string; name: string; css: string };

const W = 1080;
const H = 1920;

function parseCssGradient(css: string, ctx: CanvasRenderingContext2D): CanvasGradient | string {
  // Prefer solid-ish fill from first color stop for canvas; draw radial/linear approx
  const colors = css.match(/#[0-9a-fA-F]{3,8}|rgba?\([^)]+\)/g) || ["#12001f", "#ff2a3c", "#00e5ff"];
  const g = ctx.createLinearGradient(0, 0, W, H);
  colors.slice(0, 4).forEach((c, i) => g.addColorStop(i / Math.max(1, colors.length - 1), c));
  return g;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawVideoCover(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  if (!video.videoWidth) {
    ctx.fillStyle = "#111";
    ctx.fillRect(x, y, w, h);
    return;
  }
  const scale = Math.max(w / video.videoWidth, h / video.videoHeight);
  const sw = w / scale;
  const sh = h / scale;
  const sx = (video.videoWidth - sw) / 2;
  const sy = (video.videoHeight - sh) / 2;
  ctx.drawImage(video, sx, sy, sw, sh, x, y, w, h);
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  if (!image.naturalWidth) {
    ctx.fillStyle = "#111";
    ctx.fillRect(x, y, w, h);
    return;
  }
  const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
  const sw = w / scale;
  const sh = h / scale;
  const sx = (image.naturalWidth - sw) / 2;
  const sy = (image.naturalHeight - sh) / 2;
  ctx.drawImage(image, sx, sy, sw, sh, x, y, w, h);
}

export class CanvasCompositor {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  scene: SceneName = "full";
  wallpaper: WallpaperStyle = {
    id: "neon",
    name: "Neon Grid",
    css: "linear-gradient(135deg,#12001f 0%,#3b0a4a 35%,#ff2a3c 72%,#00e5ff 100%)",
  };
  overlay: OverlayState = { ...DEFAULT_OVERLAY };
  cameraVideo: HTMLVideoElement | null = null;
  screenVideo: HTMLVideoElement | null = null;
  mediaVideo: HTMLVideoElement | null = null;
  wallpaperVideo: HTMLVideoElement | null = null;
  wallpaperImage: HTMLImageElement | null = null;
  broadcastProfile: BroadcastProfile = "studio_full";
  private raf = 0;
  private waveformPhase = 0;
  private running = false;

  constructor(canvas?: HTMLCanvasElement) {
    this.canvas = canvas || document.createElement("canvas");
    this.canvas.width = W;
    this.canvas.height = H;
    const ctx = this.canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("2D canvas unavailable");
    this.ctx = ctx;
  }

  applyLayout(sceneName: SceneName | string) {
    const key = String(sceneName).toLowerCase().replace(/\s+/g, "") as string;
    const map: Record<string, SceneName> = {
      full: "full",
      fullcam: "full",
      split: "split",
      splitscreen: "split",
      reaction: "reaction",
      news: "news",
      newsdesk: "news",
      shopping: "shopping",
      gaming: "gaming",
      dj: "dj",
      djradio: "dj",
      movie: "movie",
      moviemode: "movie",
      brb: "brb",
      imagewall: "imagewall",
      imagewallscreen: "imagewall",
    };
    this.scene = map[key] || (sceneName as SceneName) || "full";
    this.renderFrame();
  }

  setBroadcastProfile(profile: BroadcastProfile) {
    this.broadcastProfile = profile;
    if (profile === "dj_audio" || profile === "audio_cam") this.scene = "dj";
    if (profile === "image_wall") this.scene = "imagewall";
    this.renderFrame();
  }

  setWallpaper(w: WallpaperStyle) {
    this.wallpaper = w;
    this.wallpaperImage = null;
  }

  setWallpaperImageFromUrl(url: string) {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      this.wallpaperImage = img;
      this.renderFrame();
    };
    img.src = url;
  }

  setOverlay(partial: Partial<OverlayState>) {
    this.overlay = { ...this.overlay, ...partial };
  }

  setCamera(stream: MediaStream | null) {
    if (!stream) {
      this.cameraVideo = null;
      return;
    }
    const v = document.createElement("video");
    v.srcObject = stream;
    v.muted = true;
    v.playsInline = true;
    void v.play().catch(() => undefined);
    this.cameraVideo = v;
  }

  setScreen(stream: MediaStream | null) {
    if (!stream) {
      this.screenVideo = null;
      return;
    }
    const v = document.createElement("video");
    v.srcObject = stream;
    v.muted = true;
    v.playsInline = true;
    void v.play().catch(() => undefined);
    this.screenVideo = v;
  }

  start() {
    if (this.running) return;
    this.running = true;
    const loop = () => {
      this.renderFrame();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  captureStream(fps = 30): MediaStream {
    return this.canvas.captureStream(fps);
  }

  private drawWallpaper() {
    const { ctx } = this;
    if (this.wallpaperImage?.complete && this.wallpaperImage.naturalWidth > 0) {
      drawImageCover(ctx, this.wallpaperImage, 0, 0, W, H);
      ctx.fillStyle = "rgba(0,0,0,0.25)";
      ctx.fillRect(0, 0, W, H);
      return;
    }
    if (this.wallpaperVideo && this.wallpaperVideo.readyState >= 2) {
      drawVideoCover(ctx, this.wallpaperVideo, 0, 0, W, H);
      return;
    }
    ctx.fillStyle = parseCssGradient(this.wallpaper.css, ctx) as CanvasGradient;
    ctx.fillRect(0, 0, W, H);
    // grid overlay
    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y < H; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    const vignette = ctx.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, H * 0.85);
    vignette.addColorStop(0, "rgba(0,0,0,0)");
    vignette.addColorStop(1, "rgba(0,0,0,0.35)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  private drawEnterpriseFrame(title: string, subtitle: string) {
    const { ctx } = this;
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    roundRect(ctx, 40, 130, W - 80, 56, 14);
    ctx.fill();
    ctx.fillStyle = "#00e5ff";
    ctx.font = "bold 14px Space Grotesk, sans-serif";
    ctx.fillText("TIKCAST ENTERPRISE", 56, 155);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 26px Space Grotesk, sans-serif";
    ctx.fillText(title, 56, 184);
    if (subtitle) {
      ctx.fillStyle = "rgba(255,255,255,0.65)";
      ctx.font = "16px Space Grotesk, sans-serif";
      ctx.fillText(subtitle, 56, 208);
    }
  }

  private drawChrome() {
    const { ctx, overlay } = this;
    // top bar
    const grad = ctx.createLinearGradient(0, 0, 0, 120);
    grad.addColorStop(0, "rgba(0,0,0,0.7)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, 120);

    ctx.fillStyle = "#ff2a3c";
    roundRect(ctx, 36, 36, overlay.live ? 110 : 150, 40, 10);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 22px Space Grotesk, sans-serif";
    ctx.fillText(overlay.live ? "● LIVE" : "PREVIEW", 48, 64);
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.font = "bold 26px Space Grotesk, sans-serif";
    ctx.fillText("TIKCAST", 200, 64);

    // viewers pill
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    roundRect(ctx, W - 200, 36, 160, 40, 20);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 20px Space Grotesk, sans-serif";
    ctx.fillText(`👁 ${overlay.viewers.toLocaleString()}`, W - 180, 64);

    // now playing
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    roundRect(ctx, 36, 100, 520, 36, 18);
    ctx.fill();
    ctx.fillStyle = "#00e5ff";
    ctx.font = "bold 18px Space Grotesk, sans-serif";
    ctx.fillText(`♪ NOW PLAYING • ${overlay.nowPlaying.slice(0, 36)}`, 52, 124);
  }

  private drawLowerThird() {
    if (this.scene === "brb" || this.scene === "movie") return;
    const { ctx, overlay } = this;
    ctx.fillStyle = "rgba(0,0,0,0.65)";
    roundRect(ctx, 36, H - 160, 620, 90, 18);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 28px Space Grotesk, sans-serif";
    ctx.fillText(overlay.lowerThirdTitle, 56, H - 110);
    ctx.fillStyle = "#00e5ff";
    ctx.font = "bold 18px Space Grotesk, sans-serif";
    ctx.fillText(`${this.scene.toUpperCase()} • ${overlay.lowerThirdSub}`, 56, H - 78);
  }

  private drawShopCard() {
    if (this.scene !== "shopping" || !this.overlay.shopVisible) return;
    const { ctx, overlay } = this;
    const y = H - 320;
    ctx.fillStyle = "#fff";
    roundRect(ctx, 36, y, W - 72, 130, 24);
    ctx.fill();
    ctx.fillStyle = overlay.productColor;
    roundRect(ctx, 56, y + 20, 90, 90, 16);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 36px Space Grotesk, sans-serif";
    ctx.fillText(overlay.productTitle[0] || "P", 86, y + 80);
    ctx.fillStyle = overlay.productColor;
    ctx.font = "bold 16px Space Grotesk, sans-serif";
    ctx.fillText(`${overlay.productTag} • SHOP`, 170, y + 40);
    ctx.fillStyle = "#111";
    ctx.font = "bold 26px Space Grotesk, sans-serif";
    ctx.fillText(overlay.productTitle.slice(0, 28), 170, y + 78);
    ctx.fillStyle = "#666";
    ctx.font = "20px Space Grotesk, sans-serif";
    ctx.fillText(`${overlay.productPrice}  • Tap to buy in TikTok`, 170, y + 112);
  }

  private drawCamPiP(x: number, y: number, w: number, h: number) {
    const { ctx } = this;
    ctx.save();
    roundRect(ctx, x, y, w, h, 18);
    ctx.clip();
    if (this.cameraVideo) drawVideoCover(ctx, this.cameraVideo, x, y, w, h);
    else {
      ctx.fillStyle = "#00e5ff";
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = "#000";
      ctx.font = "bold 22px Space Grotesk, sans-serif";
      ctx.fillText("CAM", x + w / 2 - 28, y + h / 2 + 8);
    }
    ctx.restore();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 4;
    roundRect(ctx, x, y, w, h, 18);
    ctx.stroke();
  }

  private drawWaveform(y: number) {
    const { ctx } = this;
    this.waveformPhase += 0.18;
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    roundRect(ctx, 60, y, W - 120, 120, 16);
    ctx.fill();
    for (let i = 0; i < 48; i++) {
      const h = 20 + Math.abs(Math.sin(this.waveformPhase + i * 0.35)) * 70;
      ctx.fillStyle = i % 3 === 0 ? "#ff2a3c" : "#00e5ff";
      ctx.fillRect(80 + i * 20, y + 100 - h, 12, h);
    }
  }

  private layoutImageWall() {
    const { ctx } = this;
    this.drawEnterpriseFrame("IMAGE WALL", "Brand background · upload or preset");
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    roundRect(ctx, 48, H - 200, W - 96, 72, 16);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 22px Space Grotesk, sans-serif";
    ctx.fillText(this.overlay.lowerThirdTitle, 72, H - 155);
    ctx.fillStyle = "#00e5ff";
    ctx.font = "16px Space Grotesk, sans-serif";
    ctx.fillText(this.overlay.lowerThirdSub, 72, H - 125);
    if (this.broadcastProfile === "audio_cam" || (this.broadcastProfile === "studio_full" && this.cameraVideo)) {
      this.drawCamPiP(W - 280, H - 520, 220, 280);
    }
  }

  private layoutFull() {
    const { ctx } = this;
    this.drawEnterpriseFrame("FULL CAM", "Solo · face-forward");
    const x = 48,
      y = 240,
      w = W - 96,
      h = H - 500;
    ctx.save();
    roundRect(ctx, x, y, w, h, 28);
    ctx.clip();
    if (this.cameraVideo) drawVideoCover(ctx, this.cameraVideo, x, y, w, h);
    else {
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = "#fff";
      ctx.font = "bold 48px Space Grotesk, sans-serif";
      ctx.fillText("LIVE FROM", x + w / 2 - 140, y + h / 2 - 20);
      ctx.fillText("THE STUDIO", x + w / 2 - 160, y + h / 2 + 40);
    }
    if (this.screenVideo) {
      ctx.fillStyle = "rgba(0,0,0,0.7)";
      roundRect(ctx, x + w - 220, y + 20, 190, 40, 20);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "bold 18px Space Grotesk, sans-serif";
      ctx.fillText("SCREEN SHARE", x + w - 200, y + 46);
    }
    ctx.restore();
  }

  private layoutSplit() {
    const { ctx } = this;
    this.drawEnterpriseFrame("SPLIT", "2-up talk · host + guest");
    const gap = 28;
    const top = 240;
    const h = (H - 320 - gap) / 2;
    const drawPane = (y: number, label: string, guest: boolean) => {
      ctx.save();
      roundRect(ctx, 48, y, W - 96, h, 28);
      ctx.clip();
      if (!guest && this.cameraVideo) drawVideoCover(ctx, this.cameraVideo, 48, y, W - 96, h);
      else if (guest && this.screenVideo) drawVideoCover(ctx, this.screenVideo, 48, y, W - 96, h);
      else {
        ctx.fillStyle = guest ? "rgba(255,42,60,0.45)" : "rgba(0,229,255,0.35)";
        ctx.fillRect(48, y, W - 96, h);
      }
      ctx.restore();
      ctx.fillStyle = "#fff";
      ctx.font = "bold 28px Space Grotesk, sans-serif";
      ctx.fillText(label, 80, y + h - 36);
    };
    drawPane(top, "HOST", false);
    drawPane(top + h + gap, "GUEST", true);
  }

  private layoutShopping() {
    const { ctx, overlay } = this;
    this.drawEnterpriseFrame("SHOPPING", "Sell live · product hero + host");
    const x = 48,
      y = 240,
      w = W - 96,
      h = H - 560;
    ctx.save();
    roundRect(ctx, x, y, w, h, 28);
    ctx.clip();
    if (this.cameraVideo) drawVideoCover(ctx, this.cameraVideo, x, y, w, h);
    else {
      ctx.fillStyle = "rgba(0,0,0,0.4)";
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = "#fff";
      ctx.font = "bold 40px Space Grotesk, sans-serif";
      ctx.fillText("HOST ON CAM", x + w / 2 - 140, y + h / 2);
    }
    ctx.restore();
    ctx.fillStyle = overlay.productColor;
    roundRect(ctx, 72, y + h - 100, 200, 36, 10);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 16px Space Grotesk, sans-serif";
    ctx.fillText(overlay.productTag, 92, y + h - 76);
  }

  private layoutReaction() {
    const { ctx } = this;
    this.drawEnterpriseFrame("REACTION", "Watch + react · clip + face cam");
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    roundRect(ctx, 48, 160, W - 96, 900, 28);
    ctx.fill();
    if (this.mediaVideo || this.screenVideo) {
      drawVideoCover(ctx, (this.mediaVideo || this.screenVideo)!, 48, 160, W - 96, 900);
    } else {
      ctx.fillStyle = "#fff";
      ctx.font = "bold 36px Space Grotesk, sans-serif";
      ctx.fillText("WATCHING: Viral Clip", W / 2 - 200, 600);
    }
    this.drawCamPiP(48, 1100, 280, 360);
  }

  private layoutNews() {
    const { ctx } = this;
    this.drawEnterpriseFrame("NEWS DESK", "Headlines · breaking lower third");
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    roundRect(ctx, 48, 180, W - 96, 1200, 28);
    ctx.fill();
    ctx.fillStyle = "#ff2a3c";
    roundRect(ctx, W / 2 - 90, 420, 180, 44, 8);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 22px Space Grotesk, sans-serif";
    ctx.fillText("BREAKING", W / 2 - 60, 450);
    ctx.font = "bold 52px Space Grotesk, sans-serif";
    ctx.fillText("TIKCAST HITS", W / 2 - 200, 560);
    ctx.fillText("1M LIVE VIEWERS", W / 2 - 240, 630);
    this.drawCamPiP(W - 320, 1280, 240, 300);
    ctx.fillStyle = "#ff2a3c";
    roundRect(ctx, 48, H - 220, W - 96, 80, 16);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 24px Space Grotesk, sans-serif";
    ctx.fillText("LIVE DESK • creators, shopping & music", 80, H - 170);
  }

  private layoutGaming() {
    const { ctx } = this;
    this.drawEnterpriseFrame("GAMING", "Gameplay + cam · PiP overlay");
    ctx.fillStyle = "#120a2a";
    roundRect(ctx, 48, 160, W - 96, 1100, 28);
    ctx.fill();
    if (this.screenVideo) drawVideoCover(ctx, this.screenVideo, 48, 160, W - 96, 1100);
    else {
      ctx.fillStyle = "#b48cff";
      ctx.font = "bold 48px Space Grotesk, sans-serif";
      ctx.fillText("GAMEPLAY", W / 2 - 140, 700);
    }
    this.drawCamPiP(W - 300, 1000, 220, 280);
  }

  private layoutDj() {
    const { ctx } = this;
    const audioOnly = this.broadcastProfile === "dj_audio";
    this.drawEnterpriseFrame(
      audioOnly ? "DJ · AUDIO ONLY" : "DJ RADIO",
      audioOnly ? "Music + mic — no camera required" : "Music show · waveform + optional cam"
    );
    // vinyl
    ctx.beginPath();
    ctx.arc(W / 2, 520, 220, 0, Math.PI * 2);
    ctx.fillStyle = "#111";
    ctx.fill();
    ctx.lineWidth = 18;
    ctx.strokeStyle = "#222";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(W / 2, 520, 70, 0, Math.PI * 2);
    ctx.fillStyle = "#ff2a3c";
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 18px Space Grotesk, sans-serif";
    ctx.fillText("TIKCAST", W / 2 - 48, 516);
    ctx.fillText("RADIO", W / 2 - 40, 540);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 42px Space Grotesk, sans-serif";
    ctx.fillText("DJ RADIO — MIDNIGHT MIX", W / 2 - 300, 820);
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.font = "24px Space Grotesk, sans-serif";
    ctx.fillText(this.overlay.nowPlaying, W / 2 - 220, 870);
    this.drawWaveform(940);
    const showCam =
      this.broadcastProfile === "audio_cam" ||
      this.broadcastProfile === "studio_full" ||
      (this.broadcastProfile === "image_wall" && Boolean(this.cameraVideo));
    if (showCam && !audioOnly) {
      this.drawCamPiP(W - 300, 1300, 220, 280);
    }
  }

  private layoutMovie() {
    const { ctx } = this;
    this.drawEnterpriseFrame("MOVIE", "Cinema · letterbox feature");
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, 180);
    ctx.fillRect(0, H - 180, W, 180);
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    roundRect(ctx, 60, 260, W - 120, H - 520, 24);
    ctx.fill();
    if (this.mediaVideo || this.screenVideo) {
      drawVideoCover(ctx, (this.mediaVideo || this.screenVideo)!, 60, 260, W - 120, H - 520);
    } else {
      ctx.fillStyle = "#fff";
      ctx.font = "bold 48px Space Grotesk, sans-serif";
      ctx.fillText("NOW SHOWING", W / 2 - 180, H / 2);
    }
  }

  private layoutBrb() {
    const { ctx } = this;
    this.drawEnterpriseFrame("BRB", "Be right back · hold screen");
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#fff";
    ctx.font = "120px Space Grotesk, sans-serif";
    ctx.fillText("☕", W / 2 - 60, H / 2 - 120);
    ctx.font = "bold 72px Space Grotesk, sans-serif";
    ctx.fillText("BE RIGHT", W / 2 - 200, H / 2 + 20);
    ctx.fillText("BACK", W / 2 - 120, H / 2 + 100);
    ctx.font = "28px Space Grotesk, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.fillText("Grabbing a refill — drop your questions!", W / 2 - 280, H / 2 + 160);
  }

  renderFrame() {
    this.drawWallpaper();
    switch (this.scene) {
      case "split":
        this.layoutSplit();
        break;
      case "reaction":
        this.layoutReaction();
        break;
      case "news":
        this.layoutNews();
        break;
      case "gaming":
        this.layoutGaming();
        break;
      case "shopping":
        this.layoutShopping();
        break;
      case "dj":
        this.layoutDj();
        break;
      case "movie":
        this.layoutMovie();
        break;
      case "brb":
        this.layoutBrb();
        break;
      case "imagewall":
        this.layoutImageWall();
        break;
      case "full":
      default:
        if (this.broadcastProfile === "dj_audio" || this.broadcastProfile === "audio_cam") {
          this.layoutDj();
        } else if (this.broadcastProfile === "image_wall") {
          this.layoutImageWall();
        } else {
          this.layoutFull();
        }
        break;
    }
    if (this.scene !== "brb" && this.scene !== "movie") this.drawChrome();
    this.drawShopCard();
    this.drawLowerThird();
  }
}
