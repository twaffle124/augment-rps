export type BgmTrack = 'main' | 'battle';

export function isWinterHolidaySeason(date: Date = new Date()): boolean {
  const month = date.getMonth(); // 0 = Jan, 11 = Dec
  return month === 11 || month === 0 || month === 1;
}

const BGM_URLS: Record<'main' | 'main_holiday' | 'battle', string> = {
  main: '/bgm/Main%20BGM.mp3',
  main_holiday: '/bgm/Main%20BGM(Holiday%20Ver.).mp3',
  battle: '/bgm/Battle%20BGM.mp3',
};

class BgmManager {
  private audio: HTMLAudioElement | null = null;
  private currentTrack: BgmTrack | null = null;
  private currentSrc: string | null = null;
  private enabled = true;
  private baseVolume = 0.36;
  private listenersBound = false;
  private fadeTimer: number | null = null;

  private resolveSrc(track: BgmTrack): string {
    if (track === 'battle') return BGM_URLS.battle;
    return isWinterHolidaySeason() ? BGM_URLS.main_holiday : BGM_URLS.main;
  }

  private clearFade(): void {
    if (this.fadeTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
  }

  private fadeVolume(
    toVolume: number,
    durationMs: number,
    onDone?: () => void,
  ): void {
    const el = this.audio;
    if (!el || typeof window === 'undefined') {
      onDone?.();
      return;
    }
    this.clearFade();
    const fromVolume = el.volume;
    if (durationMs <= 0 || Math.abs(toVolume - fromVolume) < 0.005) {
      el.volume = Math.max(0, Math.min(1, toVolume));
      onDone?.();
      return;
    }

    const stepMs = 30;
    const totalSteps = Math.max(1, Math.round(durationMs / stepMs));
    let step = 0;

    this.fadeTimer = window.setInterval(() => {
      step += 1;
      const ratio = Math.min(1, step / totalSteps);
      el.volume = Math.max(0, Math.min(1, fromVolume + (toVolume - fromVolume) * ratio));
      if (ratio >= 1) {
        this.clearFade();
        onDone?.();
      }
    }, stepMs);
  }

  private ensureAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.audio) {
      const el = new Audio();
      el.loop = true;
      el.preload = 'auto';
      el.volume = 0;
      this.audio = el;
    }
    this.bindGlobalListeners();
    return this.audio;
  }

  private bindGlobalListeners(): void {
    if (this.listenersBound || typeof window === 'undefined') return;
    this.listenersBound = true;

    const unlockAndPlay = () => {
      if (!this.enabled || !this.currentTrack) return;
      this.tryPlayWithFade();
    };

    const handleVisibility = () => {
      const el = this.audio;
      if (!el) return;
      if (document.visibilityState === 'hidden') {
        this.clearFade();
        el.pause();
      } else if (document.visibilityState === 'visible' && this.enabled && this.currentTrack) {
        this.tryPlayWithFade();
      }
    };

    window.addEventListener('pointerdown', unlockAndPlay, { passive: true });
    window.addEventListener('keydown', unlockAndPlay, { passive: true });
    document.addEventListener('visibilitychange', handleVisibility);
  }

  private tryPlayWithFade(): void {
    const el = this.ensureAudio();
    if (!el || !this.enabled || !this.currentSrc) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    if (!el.paused) return;
    el.volume = 0;
    el
      .play()
      .then(() => {
        this.fadeVolume(this.baseVolume, 550);
      })
      .catch(() => {
        // Browser autoplay policy blocked until user gesture; global listener will retry.
      });
  }

  public setTrack(track: BgmTrack): void {
    const nextSrc = this.resolveSrc(track);
    this.currentTrack = track;

    const el = this.ensureAudio();
    if (!el) return;

    if (this.currentSrc === nextSrc) {
      if (this.enabled) this.tryPlayWithFade();
      return;
    }

    const switchToNext = () => {
      if (this.currentTrack !== track) return;
      this.currentSrc = nextSrc;
      el.pause();
      el.src = nextSrc;
      el.currentTime = 0;
      if (this.enabled) {
        this.tryPlayWithFade();
      }
    };

    if (!el.paused && el.volume > 0.01) {
      this.fadeVolume(0, 420, switchToNext);
    } else {
      switchToNext();
    }
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    const el = this.ensureAudio();
    if (!el) return;

    if (enabled) {
      if (this.currentTrack && !this.currentSrc) {
        this.currentSrc = this.resolveSrc(this.currentTrack);
        el.src = this.currentSrc;
      }
      this.tryPlayWithFade();
    } else {
      if (!el.paused) {
        this.fadeVolume(0, 300, () => {
          if (!this.enabled) el.pause();
        });
      } else {
        this.clearFade();
        el.pause();
      }
    }
  }

  public isHolidayActive(): boolean {
    return isWinterHolidaySeason();
  }
}

export const bgm = new BgmManager();
