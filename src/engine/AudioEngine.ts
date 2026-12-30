import { gameStore } from '../state/GameStore';
import { eventBus } from '../state/EventBus';

/**
 * Zero-dependency Web Audio 16-bit JRPG SFX & warm ambient music synth.
 */
class AudioEngine {
  private ctx: AudioContext | null = null;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private currentMode: 'village' | 'dungeon' = 'village';

  constructor() {
    eventBus.on('audio:play', (sfx) => this.play(sfx));
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
    this.startBgm(this.currentMode);
  }

  public setMode(mode: 'village' | 'dungeon'): void {
    this.currentMode = mode;
    this.bgmStep = 0;
  }

  public startBgm(mode: 'village' | 'dungeon'): void {
    this.currentMode = mode;
    if (this.bgmTimer !== null) return;
    const villageNotes = [261.63, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66, 329.63];
    const dungeonNotes = [220.0, 261.63, 293.66, 261.63, 246.94, 196.0, 220.0, 164.81];

    this.bgmTimer = window.setInterval(() => {
      const settings = gameStore.save.settings;
      if (!settings.musicEnabled || settings.masterVolume <= 0.01) return;
      if (!this.ctx || this.ctx.state !== 'running') return;

      const scale = this.currentMode === 'village' ? villageNotes : dungeonNotes;
      const freq = scale[this.bgmStep % scale.length];
      this.bgmStep++;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = this.currentMode === 'village' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);

      const vol = 0.028 * settings.masterVolume;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.58);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.62);
    }, 640);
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
