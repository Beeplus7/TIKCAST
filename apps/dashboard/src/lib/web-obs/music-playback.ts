/**
 * Route licensed CDN stream_url into Web Audio (never download to disk).
 * Crossfade 3s + auto-duck when mic is hot.
 */
export class LicensedMusicPlayer {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private current: {
    el: HTMLAudioElement;
    src: MediaElementAudioSourceNode;
    gain: GainNode;
  } | null = null;
  private ducking = false;
  private micSilentSince = 0;

  ensure() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = 1;
      this.master.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  get destinationStream(): MediaStream | null {
    if (!this.ctx || !this.master) return null;
    const dest = this.ctx.createMediaStreamDestination();
    this.master.connect(dest);
    return dest.stream;
  }

  async play(streamUrl: string, volume = 0.8, crossfadeSec = 3) {
    const ctx = this.ensure();
    await ctx.resume();
    const el = new Audio();
    el.crossOrigin = "anonymous";
    el.src = streamUrl; // CDN only
    el.loop = false;
    await el.play().catch(() => undefined);

    const src = ctx.createMediaElementSource(el);
    const gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(gain);
    gain.connect(this.master!);

    const now = ctx.currentTime;
    gain.gain.linearRampToValueAtTime(volume, now + crossfadeSec);

    if (this.current) {
      const old = this.current;
      old.gain.gain.cancelScheduledValues(now);
      old.gain.gain.linearRampToValueAtTime(0, now + crossfadeSec);
      setTimeout(() => {
        old.el.pause();
        old.el.src = "";
        try {
          old.src.disconnect();
          old.gain.disconnect();
        } catch {
          /* ignore */
        }
      }, crossfadeSec * 1000 + 50);
    }

    this.current = { el, src, gain };
  }

  pause() {
    this.current?.el.pause();
  }

  stop() {
    if (!this.current) return;
    this.current.el.pause();
    this.current.el.src = "";
    try {
      this.current.src.disconnect();
      this.current.gain.disconnect();
    } catch {
      /* ignore */
    }
    this.current = null;
  }

  setVolume(v: number) {
    if (!this.current || !this.ctx) return;
    const target = this.ducking ? Math.min(v, 0.2) : v;
    this.current.gain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05);
  }

  /** Call from analyser when mic RMS > threshold */
  onMicLevel(level01: number, threshold = 0.35) {
    if (!this.current || !this.ctx) return;
    const now = Date.now();
    if (level01 > threshold) {
      this.ducking = true;
      this.micSilentSince = 0;
      this.current.gain.gain.setTargetAtTime(0.2, this.ctx.currentTime, 0.08);
    } else {
      if (!this.micSilentSince) this.micSilentSince = now;
      if (this.ducking && now - this.micSilentSince > 2000) {
        this.ducking = false;
        this.current.gain.gain.setTargetAtTime(0.8, this.ctx.currentTime, 0.15);
      }
    }
  }
}
