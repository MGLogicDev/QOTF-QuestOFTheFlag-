class AudioEngine {
  private audioCtx: AudioContext | null = null;
  private bgmAudio: HTMLAudioElement;
  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private muted = false;

  constructor() {
    this.bgmAudio = new Audio();
    this.bgmAudio.loop = true;
  }

  public setMuted(nextMuted: boolean): void {
    this.muted = nextMuted;
    this.bgmAudio.muted = nextMuted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public ensureContext(): AudioContext | null {
    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioContextCtor) return null;
    if (!this.audioCtx) {
      this.audioCtx = new AudioContextCtor();
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  public playClickTone(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = 220;
    gain.gain.value = 0.0001;
    osc.connect(gain);
    gain.connect(ctx.destination);
    const now = ctx.currentTime;
    gain.gain.exponentialRampToValueAtTime(0.22, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playOptionTone(isCorrect: boolean): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isCorrect ? 'triangle' : 'sawtooth';
    osc.frequency.value = isCorrect ? 480 : 220;
    gain.gain.value = 0.0001;
    osc.connect(gain);
    gain.connect(ctx.destination);
    const now = ctx.currentTime;
    gain.gain.exponentialRampToValueAtTime(0.32, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playTickTone(urgent: boolean): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = urgent ? 900 : 620;
    gain.gain.value = 0.0001;
    osc.connect(gain);
    gain.connect(ctx.destination);
    const now = ctx.currentTime;
    gain.gain.exponentialRampToValueAtTime(0.14, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public startUrgentTick(getIsUrgent: () => boolean): void {
    if (this.tickTimer) return;
    this.tickTimer = setInterval(() => {
      this.playTickTone(getIsUrgent());
    }, 500);
  }

  public stopTickingSound(): void {
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }

  public playCelebrationTone(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.value = 0.0001;
      osc.connect(gain);
      gain.connect(ctx.destination);
      const now = ctx.currentTime + index * 0.16;
      gain.gain.exponentialRampToValueAtTime(0.6, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
      osc.start(now);
      osc.stop(now + 0.34);
    });
  }

  public startBgm(track: string, volume: number): void {
    this.stopBgm();
    if (!track || track === 'none') return;
    this.bgmAudio.src = track;
    this.bgmAudio.volume = Math.max(0, Math.min(1, volume));
    this.bgmAudio.play().catch(() => {
      // Autoplay blocked or track unavailable
    });
  }

  public setBgmVolume(volume: number): void {
    this.bgmAudio.volume = Math.max(0, Math.min(1, volume));
  }

  public stopBgm(): void {
    this.bgmAudio.pause();
    this.bgmAudio.currentTime = 0;
  }
}

export const audioEngine = new AudioEngine();
