import { gameStore } from '../state/GameStore';
import { eventBus } from '../state/EventBus';

export type MusicMode = 'village' | 'dungeon_ruins' | 'dungeon_deepwood' | 'boss';

const TRACK_URLS: Record<MusicMode, string> = {
  village: '/assets/audio/starfall_haven.mp3',
  dungeon_ruins: '/assets/audio/mossveil_ruin.mp3',
  dungeon_deepwood: '/assets/audio/misty_emerald_deepwood.mp3',
  boss: '/assets/audio/boss_encounter.mp3',
};

// Target base loudness for streamed MP3 background tracks (multiplied by masterVolume)
const BASE_MUSIC_GAIN = 0.42;
const CROSSFADE_MS = 1000;
const FADE_TICK_MS = 33;

/**
 * Audio Engine:
 * - Streamed, seamlessly looping MP3 background music with ~1.0s crossfades:
 *   * village          -> Starfall Haven
 *   * dungeon_ruins    -> Mossveil Ruin
 *   * dungeon_deepwood -> Misty Emerald Deepwood
 *   * boss             -> Boss Encounter
 * - WebAudio synthesized SFX for crisp combat & UI feedback.
 */
class AudioEngine {
  private ctx: AudioContext | null = null;
  private tracks: Partial<Record<MusicMode, HTMLAudioElement>> = {};
  private trackGains: Record<MusicMode, number> = {
    village: 0,
    dungeon_ruins: 0,
    dungeon_deepwood: 0,
    boss: 0,
  };
  private currentMode: MusicMode = 'village';
  private activeModes = new Set<MusicMode>();
  private fadeTimer: number | null = null;
  private lastTickMs = 0;
  private unlocked = false;
  private lastMusicEnabled = true;
  private lastMasterVol = 1;

  constructor() {
    eventBus.on('audio:play', (sfx) => this.play(sfx));
    if (typeof window !== 'undefined') {
      const settings = gameStore.save.settings;
      this.lastMusicEnabled = settings.musicEnabled;
      this.lastMasterVol = settings.masterVolume;

      gameStore.subscribe(() => {
        this.syncMusicSettings();
      });

      // Cleanly unlock audio on first user gesture anywhere on the page
      const unlockOnce = () => {
        this.unlock();
        if (this.unlocked) {
          window.removeEventListener('pointerdown', unlockOnce, true);
          window.removeEventListener('keydown', unlockOnce, true);
          window.removeEventListener('touchstart', unlockOnce, true);
        }
      };
      window.addEventListener('pointerdown', unlockOnce, true);
      window.addEventListener('keydown', unlockOnce, true);
      window.addEventListener('touchstart', unlockOnce, true);
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getOrCreateTrack(mode: MusicMode): HTMLAudioElement | null {
    if (typeof Audio === 'undefined') return null;
    let audio = this.tracks[mode];
    if (!audio) {
      audio = new Audio(TRACK_URLS[mode]);
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = 0;
      this.tracks[mode] = audio;
    }
    return audio;
  }

  private targetMasterMusicVolume(): number {
    const settings = gameStore.save.settings;
    if (!settings.musicEnabled || settings.masterVolume <= 0.001) return 0;
    return Math.max(0, Math.min(1, settings.masterVolume * BASE_MUSIC_GAIN));
  }

  private applyTrackVolumes(): void {
    const master = this.targetMasterMusicVolume();
    (Object.keys(TRACK_URLS) as MusicMode[]).forEach((mode) => {
      const audio = this.tracks[mode];
      if (!audio) return;
      audio.volume = Math.max(0, Math.min(1, this.trackGains[mode] * master));
    });
  }

  private startTrackPlayback(mode: MusicMode, restartIfStopped = false): void {
    const audio = this.getOrCreateTrack(mode);
    if (!audio) return;
    if (restartIfStopped && audio.paused && mode !== 'boss') {
      // Keep dungeon exploration position when returning from boss encounter
    } else if (mode === 'boss' && audio.paused && this.trackGains.boss <= 0.001) {
      audio.currentTime = 0;
    }

    const p = audio.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        this.unlocked = true;
        this.applyTrackVolumes();
      }).catch(() => {
        // Autoplay blocked until next user gesture; unlock() will retry
      });
    } else {
      this.unlocked = true;
    }
  }

  private ensureFadeLoop(): void {
    if (this.fadeTimer !== null || typeof window === 'undefined') return;
    this.lastTickMs = performance.now();
    this.fadeTimer = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(120, Math.max(1, now - this.lastTickMs));
      this.lastTickMs = now;
      const step = dt / CROSSFADE_MS;

      let stillFading = false;
      const enabled = this.targetMasterMusicVolume() > 0;

      (Object.keys(TRACK_URLS) as MusicMode[]).forEach((mode) => {
        const audio = this.tracks[mode];
        const target = enabled && mode === this.currentMode ? 1 : 0;
        const cur = this.trackGains[mode];
        if (Math.abs(cur - target) > 0.001) {
          stillFading = true;
          const next = cur < target ? Math.min(target, cur + step) : Math.max(target, cur - step);
          this.trackGains[mode] = next;
          if (next <= 0.001 && target === 0 && audio && !audio.paused) {
            audio.pause();
            this.activeModes.delete(mode);
          }
        } else {
          this.trackGains[mode] = target;
          if (target === 0 && audio && !audio.paused) {
            audio.pause();
            this.activeModes.delete(mode);
          }
        }
      });

      this.applyTrackVolumes();

      if (!stillFading && this.fadeTimer !== null) {
        window.clearInterval(this.fadeTimer);
        this.fadeTimer = null;
      }
    }, FADE_TICK_MS);
  }

  private syncMusicSettings(): void {
    const settings = gameStore.save.settings;
    const enabled = settings.musicEnabled && settings.masterVolume > 0.001;
    const wasEnabled = this.lastMusicEnabled && this.lastMasterVol > 0.001;
    this.lastMusicEnabled = settings.musicEnabled;
    this.lastMasterVol = settings.masterVolume;

    if (enabled && !wasEnabled) {
      // Fade current track back in smoothly
      this.activeModes.add(this.currentMode);
      this.startTrackPlayback(this.currentMode);
      this.ensureFadeLoop();
    } else if (!enabled && wasEnabled) {
      // Fade all tracks out smoothly (or mute immediately)
      this.ensureFadeLoop();
    } else {
      this.applyTrackVolumes();
    }
  }

  public unlock(): void {
    this.ensureContext();
    this.unlocked = true;
    // Preload current track and start playing if music is enabled
    if (this.targetMasterMusicVolume() > 0) {
      const audio = this.getOrCreateTrack(this.currentMode);
      if (audio && audio.paused) {
        this.activeModes.add(this.currentMode);
        this.startTrackPlayback(this.currentMode);
        this.ensureFadeLoop();
      }
    }
  }

  public setMode(mode: MusicMode | 'dungeon'): void {
    const resolved: MusicMode = mode === 'dungeon' ? 'dungeon_ruins' : mode;
    const changed = this.currentMode !== resolved;
    this.currentMode = resolved;

    if (this.targetMasterMusicVolume() <= 0) {
      // Track still switches logically; when unmuted, the right track fades in
      this.trackGains[resolved] = 0;
      return;
    }

    const audio = this.getOrCreateTrack(resolved);
    if (!audio) return;

    if (changed || audio.paused) {
      this.activeModes.add(resolved);
      this.startTrackPlayback(resolved);
      this.ensureFadeLoop();
    }
  }

  public startBgm(mode: MusicMode | 'dungeon'): void {
    this.setMode(mode);
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume = 0.14,
    delay = 0
  ): void {
    const settings = gameStore.save.settings;
    if (!settings.sfxEnabled || settings.masterVolume <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);
    }
    const peak = Math.max(0.001, volume * settings.masterVolume);
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public play(name: string): void {
    switch (name) {
      case 'swing':
        this.tone(420, 150, 0.09, 'triangle', 0.12);
        break;
      case 'hit':
        this.tone(180, 65, 0.08, 'square', 0.11);
        this.tone(320, 120, 0.06, 'sawtooth', 0.07, 0.01);
        break;
      case 'crit':
        this.tone(520, 180, 0.11, 'square', 0.14);
        this.tone(860, 420, 0.14, 'triangle', 0.12, 0.03);
        break;
      case 'dodge':
        this.tone(240, 560, 0.13, 'sine', 0.11);
        break;
      case 'skill':
        this.tone(320, 680, 0.16, 'triangle', 0.14);
        this.tone(480, 920, 0.18, 'sine', 0.1, 0.04);
        break;
      case 'combo':
        this.tone(440, 880, 0.14, 'triangle', 0.15);
        this.tone(660, 1180, 0.18, 'square', 0.1, 0.05);
        break;
      case 'hurt':
        this.tone(150, 72, 0.15, 'sawtooth', 0.15);
        break;
      case 'coin':
        this.tone(880, 880, 0.06, 'square', 0.08);
        this.tone(1320, 1320, 0.12, 'square', 0.08, 0.06);
        break;
      case 'gather':
        this.tone(520, 780, 0.1, 'triangle', 0.11);
        break;
      case 'potion':
        this.tone(360, 720, 0.18, 'sine', 0.13);
        this.tone(540, 980, 0.16, 'triangle', 0.1, 0.08);
        break;
      case 'forge':
        this.tone(620, 260, 0.1, 'square', 0.13);
        this.tone(820, 410, 0.15, 'triangle', 0.12, 0.09);
        break;
      case 'levelup':
        this.tone(523.25, 523.25, 0.1, 'triangle', 0.14, 0);
        this.tone(659.25, 659.25, 0.1, 'triangle', 0.14, 0.09);
        this.tone(783.99, 783.99, 0.12, 'triangle', 0.14, 0.18);
        this.tone(1046.5, 1046.5, 0.28, 'triangle', 0.16, 0.28);
        break;
      case 'splash':
        this.tone(280, 110, 0.16, 'sine', 0.12);
        break;
      case 'barrier':
        this.tone(240, 580, 0.28, 'triangle', 0.14);
        this.tone(360, 860, 0.34, 'sine', 0.12, 0.08);
        break;
      case 'ui_confirm':
        this.tone(540, 720, 0.08, 'triangle', 0.09);
        break;
      case 'ui_click':
      default:
        this.tone(420, 480, 0.05, 'triangle', 0.07);
        break;
    }
  }
}

export const audioEngine = new AudioEngine();
