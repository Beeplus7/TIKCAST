export type MixerLevels = { mic: number; music: number; video: number; master: number };

/**
 * Web Audio mixer: mic + music + video → compressor → MediaStreamDestination
 */
export class AudioMixer {
  readonly ctx: AudioContext;
  readonly micGain: GainNode;
  readonly musicGain: GainNode;
  readonly videoGain: GainNode;
  readonly masterGain: GainNode;
  readonly compressor: DynamicsCompressorNode;
  readonly destination: MediaStreamAudioDestinationNode;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private musicSource: MediaStreamAudioSourceNode | AudioBufferSourceNode | null = null;
  private videoSource: MediaStreamAudioSourceNode | null = null;
  private analyser: AnalyserNode;
  private data: Uint8Array<ArrayBuffer>;

  constructor() {
    this.ctx = new AudioContext();
    this.micGain = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();
    this.videoGain = this.ctx.createGain();
    this.masterGain = this.ctx.createGain();
    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -24;
    this.compressor.knee.value = 12;
    this.compressor.ratio.value = 4;
    this.compressor.attack.value = 0.01;
    this.compressor.release.value = 0.2;
    this.destination = this.ctx.createMediaStreamDestination();
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.data = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

    this.micGain.connect(this.masterGain);
    this.musicGain.connect(this.masterGain);
    this.videoGain.connect(this.masterGain);
    this.masterGain.connect(this.compressor);
    this.compressor.connect(this.analyser);
    this.analyser.connect(this.destination);

    this.setMic(0.72);
    this.setMusic(0.48);
    this.setVideo(0.6);
    this.masterGain.gain.value = 1;
  }

  async resume() {
    if (this.ctx.state !== "running") await this.ctx.resume();
  }

  setMic(v: number) {
    this.micGain.gain.value = Math.max(0, Math.min(1, v));
  }
  setMusic(v: number) {
    this.musicGain.gain.value = Math.max(0, Math.min(1, v));
  }
  setVideo(v: number) {
    this.videoGain.gain.value = Math.max(0, Math.min(1, v));
  }

  attachMic(stream: MediaStream) {
    this.micSource?.disconnect();
    this.micSource = this.ctx.createMediaStreamSource(stream);
    this.micSource.connect(this.micGain);
  }

  attachMusic(stream: MediaStream) {
    this.musicSource?.disconnect();
    this.musicSource = this.ctx.createMediaStreamSource(stream);
    this.musicSource.connect(this.musicGain);
  }

  attachVideoAudio(stream: MediaStream) {
    this.videoSource?.disconnect();
    if (!stream.getAudioTracks().length) return;
    this.videoSource = this.ctx.createMediaStreamSource(stream);
    this.videoSource.connect(this.videoGain);
  }

  get stream(): MediaStream {
    return this.destination.stream;
  }

  getLevels(): MixerLevels {
    this.analyser.getByteFrequencyData(this.data);
    const avg = this.data.reduce((a, b) => a + b, 0) / (this.data.length || 1) / 255;
    return {
      mic: Math.min(100, Math.round(this.micGain.gain.value * avg * 140 + this.micGain.gain.value * 20)),
      music: Math.min(100, Math.round(this.musicGain.gain.value * 55 + avg * 30)),
      video: Math.min(100, Math.round(this.videoGain.gain.value * 50 + avg * 20)),
      master: Math.min(100, Math.round(avg * 100)),
    };
  }

  async close() {
    try {
      await this.ctx.close();
    } catch {
      /* ignore */
    }
  }
}
