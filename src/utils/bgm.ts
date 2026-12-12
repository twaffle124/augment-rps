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

  private resolveSrc(track: BgmTrack): string {
    if (track === 'battle') return BGM_URLS.battle;
    return isWinterHolidaySeason() ? BGM_URLS.main_holiday : BGM_URLS.main;
  }

  private ensureAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.audio) {
      const el = new Audio();
      el.loop = true;
      el.preload = 'auto';
      el.volume = this.baseVolume;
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
      this.tryPlay();
    };

    const handleVisibility = () => {
      const el = this.audio;
      if (!el) return;
      if (document.visibilityState === 'hidden') {
        el.pause();
      } else if (document.visibilityState === 'visible' && this.enabled && this.currentTrack) {
        this.tryPlay();
      }
    };

    window.addEventListener('pointerdown', unlockAndPlay, { passive: true });
    window.addEventListener('keydown', unlockAndPlay, { passive: true });
    document.addEventListener('visibilitychange', handleVisibility);
  }

  private tryPlay(): void {
    const el = this.ensureAudio();
    if (!el || !this.enabled || !this.currentSrc) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    if (!el.paused) return;
    el.play().catch(() => {
      // Browser autoplay policy blocked until user gesture; global listener will retry.
    });
  }

  public setTrack(track: BgmTrack): void {
    const nextSrc = this.resolveSrc(track);
    this.currentTrack = track;

    const el = this.ensureAudio();
    if (!el) return;

    if (this.currentSrc !== nextSrc) {
      this.currentSrc = nextSrc;
      el.pause();
      el.src = nextSrc;
      el.currentTime = 0;
    }

    if (this.enabled) {
      this.tryPlay();
    } else {
      el.pause();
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
      this.tryPlay();
    } else {
      el.pause();
    }
  }

  public isHolidayActive(): boolean {
    return isWinterHolidaySeason();
  }
}

export const bgm = new BgmManager();
