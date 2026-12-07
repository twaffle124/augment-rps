import { AugmentTier } from '../types/game';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private hapticEnabled = true;
  private volume = 0.8;

  private getContext(): AudioContext | null {
    if (this.muted || this.volume <= 0) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getOut(ctx: AudioContext): AudioNode {
    if (!this.masterGain) {
      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(ctx.destination);
    }
    return this.masterGain;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(val: boolean): void {
    this.muted = val;
  }

  public setHapticEnabled(val: boolean): void {
    this.hapticEnabled = val;
  }

  public setVolume(percent: number): void {
    const clamped = Math.max(0, Math.min(100, percent));
    this.volume = clamped / 100;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
    }
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (!this.muted) {
      this.playClick();
    }
    return this.muted;
  }

  private vibrate(pattern: number | number[]): void {
    if (!this.hapticEnabled || typeof navigator === 'undefined') return;
    try {
      navigator.vibrate?.(pattern);
    } catch {
      // ignore unsupported browsers
    }
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  /** Mechanical Neo-Brutalist button snap */
  public playClick(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const out = this.getOut(ctx);
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.045);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  /** Chunky wooden board-game piece placement */
  public playTokenPlace(): void {
    this.vibrate(15);
    const ctx = this.getContext();
    if (!ctx) return;
    const out = this.getOut(ctx);
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.09);

    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.1);

    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.03);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1400;
    filter.Q.value = 1.5;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.15, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(out);
    noise.start(now);
  }

  /** Papery tactile card flip / deal whoosh */
  public playCardFlip(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const out = this.getOut(ctx);
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.12);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(3200, now + 0.08);
    filter.Q.value = 1.2;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    noise.start(now);

    const snap = ctx.createOscillator();
    const sGain = ctx.createGain();
    snap.type = 'triangle';
    snap.frequency.setValueAtTime(750, now + 0.055);
    snap.frequency.exponentialRampToValueAtTime(220, now + 0.095);
    sGain.gain.setValueAtTime(0.12, now + 0.055);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    snap.connect(sGain);
    sGain.connect(out);
    snap.start(now + 0.055);
    snap.stop(now + 0.105);
  }

  /** Countdown woodblock tick */
  public playTick(urgent = false): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const out = this.getOut(ctx);
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(urgent ? 980 : 660, now);
    osc.frequency.exponentialRampToValueAtTime(urgent ? 520 : 380, now + 0.045);

    gain.gain.setValueAtTime(urgent ? 0.18 : 0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  /** Analog punchy comic hit sound */
  public playHit(heavy = false): void {
    this.vibrate(heavy ? [45, 25, 65] : 28);
    const ctx = this.getContext();
    if (!ctx) return;
    const out = this.getOut(ctx);
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(heavy ? 190 : 155, now);
    osc.frequency.exponentialRampToValueAtTime(heavy ? 32 : 48, now + (heavy ? 0.24 : 0.16));

    gain.gain.setValueAtTime(heavy ? 0.52 : 0.36, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.26 : 0.17));

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + (heavy ? 0.28 : 0.18));

    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, heavy ? 0.18 : 0.11);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(heavy ? 2400 : 1700, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + (heavy ? 0.16 : 0.1));

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(heavy ? 0.35 : 0.22, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.17 : 0.1));

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(out);
    noise.start(now);
  }

  /** Critical hit comic blast + chord sting */
  public playCrit(): void {
    this.playHit(true);
    const ctx = this.getContext();
    if (!ctx) return;
    const out = this.getOut(ctx);
    const now = ctx.currentTime;

    const freqs = [330, 440, 659.25];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1800;

      osc.frequency.setValueAtTime(f, now + idx * 0.03);
      gain.gain.setValueAtTime(0.11, now + idx * 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      osc.start(now + idx * 0.03);
      osc.stop(now + 0.34);
    });
  }

  /** Dramatic event sting */
  public playDramaticEvent(): void {
    this.playHit(true);
    this.vibrate([55, 30, 85]);
    const ctx = this.getContext();
    if (!ctx) return;
    const out = this.getOut(ctx);
    const now = ctx.currentTime;

    const chord = [261.63, 329.63, 392.0, 523.25, 659.25];
    chord.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2200, now + i * 0.035);
      filter.frequency.exponentialRampToValueAtTime(600, now + i * 0.035 + 0.36);

      osc.frequency.setValueAtTime(f, now + i * 0.035);
      gain.gain.setValueAtTime(0.1, now + i * 0.035);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.035 + 0.38);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      osc.start(now + i * 0.035);
      osc.stop(now + i * 0.035 + 0.4);
    });
  }

  /** Metallic clink for draw clash */
  public playDraw(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const out = this.getOut(ctx);
    const now = ctx.currentTime;

    [420, 560].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.045);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.85, now + i * 0.045 + 0.12);

      gain.gain.setValueAtTime(0.18, now + i * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.13);

      osc.connect(gain);
      gain.connect(out);
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 0.14);
    });
  }

  /** Shield block ping */
  public playShield(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const out = this.getOut(ctx);
    const now = ctx.currentTime;

    [880, 1318.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.03);
      gain.gain.setValueAtTime(0.18, now + idx * 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + idx * 0.03);
      osc.stop(now + 0.34);
    });
  }

  /** Warm rising heal chime */
  public playHeal(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const out = this.getOut(ctx);
    const now = ctx.currentTime;

    const notes = [523.25, 659.25, 783.99];
    notes.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.06);
      gain.gain.setValueAtTime(0.14, now + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.22);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.24);
    });
  }

  /** Augment equip fanfare scaled by 4 tiers */
  public playAugmentPick(tier: AugmentTier): void {
    this.playCardFlip();
    const ctx = this.getContext();
    if (!ctx) return;
    const out = this.getOut(ctx);
    const now = ctx.currentTime;

    const notes =
      tier === 'legendary'
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
        : tier === 'epic'
          ? [440, 554.37, 659.25, 880]
          : tier === 'rare'
            ? [392, 493.88, 659.25]
            : [392, 523.25];

    notes.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = tier === 'legendary' || tier === 'epic' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.055);
      gain.gain.setValueAtTime(0.15, now + i * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.28);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.3);
    });
  }

  /** Upbeat victory fanfare */
  public playVictory(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const out = this.getOut(ctx);
    const now = ctx.currentTime;

    const seq = [
      { f: 523.25, t: 0, d: 0.12 },
      { f: 659.25, t: 0.11, d: 0.12 },
      { f: 783.99, t: 0.22, d: 0.14 },
      { f: 1046.5, t: 0.36, d: 0.42 },
    ];
    seq.forEach(({ f, t, d }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + t);
      gain.gain.setValueAtTime(0.2, now + t);
      gain.gain.exponentialRampToValueAtTime(0.001, now + t + d);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + t);
      osc.stop(now + t + d + 0.02);
    });
  }

  /** Playful defeat jingle */
  public playDefeat(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const out = this.getOut(ctx);
    const now = ctx.currentTime;

    const seq = [
      { f: 392.0, t: 0, d: 0.16 },
      { f: 369.99, t: 0.16, d: 0.16 },
      { f: 349.23, t: 0.32, d: 0.16 },
      { f: 293.66, t: 0.48, d: 0.45 },
    ];
    seq.forEach(({ f, t, d }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;

      osc.frequency.setValueAtTime(f, now + t);
      gain.gain.setValueAtTime(0.12, now + t);
      gain.gain.exponentialRampToValueAtTime(0.001, now + t + d);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      osc.start(now + t);
      osc.stop(now + t + d + 0.02);
    });
  }
}

export const sound = new SoundEngine();
