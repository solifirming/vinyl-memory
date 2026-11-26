export class VinylNoiseSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sourceNode: AudioBufferSourceNode | null = null;
  private enabled = true;
  private playing = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.ctx) return this.ctx;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    this.ctx = new AudioCtx();
    return this.ctx;
  }

  private buildLoopBuffer(ctx: AudioContext): AudioBuffer {
    const durationSec = 4;
    const length = ctx.sampleRate * durationSec;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    // 温柔粉红噪声 + 极轻微黑胶微爆豆
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let crackleEnv = 0;
    let seed = 1337;
    const nextRand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };

    for (let i = 0; i < length; i++) {
      const white = nextRand() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      const pink = (b0 + b1 + b2) * 0.16;

      if (nextRand() < 0.00042) {
        crackleEnv = 0.35 + nextRand() * 0.35;
      } else {
        crackleEnv *= 0.92;
      }
      const crackle = crackleEnv * (nextRand() * 2 - 1);
      data[i] = Math.max(-0.9, Math.min(0.9, pink + crackle));
    }
    return buffer;
  }

  async unlockAndSync(shouldPlay: boolean, isEnabled: boolean): Promise<void> {
    this.playing = shouldPlay;
    this.enabled = isEnabled;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
    } catch {
      return;
    }

    if (!this.sourceNode) {
      const buffer = this.buildLoopBuffer(ctx);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1150;
      filter.Q.value = 0.7;

      const gain = ctx.createGain();
      gain.gain.value = 0;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();

      this.sourceNode = src;
      this.masterGain = gain;
    }

    this.applyGain();
  }

  setEnabled(isEnabled: boolean): void {
    this.enabled = isEnabled;
    this.applyGain();
  }

  setPlaying(shouldPlay: boolean): void {
    this.playing = shouldPlay;
    this.applyGain();
  }

  private applyGain(): void {
    if (!this.ctx || !this.masterGain) return;
    const target = this.playing && this.enabled ? 0.045 : 0;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(target, now, 0.08);
  }

  dispose(): void {
    try {
      this.sourceNode?.stop();
      this.sourceNode?.disconnect();
      this.masterGain?.disconnect();
      void this.ctx?.close();
    } catch {
      // 忽略释放阶段的关闭异常
    }
    this.sourceNode = null;
    this.masterGain = null;
    this.ctx = null;
  }
}
