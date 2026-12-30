import { gameStore } from '../state/GameStore';
import { eventBus } from '../state/EventBus';

export type MusicMode = 'village' | 'dungeon_ruins' | 'dungeon_deepwood' | 'boss';

interface TrackDef {
  stepMs: number;
  melodyWave: OscillatorType;
  harmonyWave: OscillatorType;
  bassWave: OscillatorType;
  melody: Array<number | null>;
  harmony: Array<number | null>;
  bass: Array<number | null>;
  percussion?: Array<'k' | 's' | 'h' | null>;
  melodyVol: number;
  harmonyVol: number;
  bassVol: number;
}

// Crisp musical note frequencies (Hz)
const N: Record<string, number> = {
  E2: 82.41, F2: 87.31, Fs2: 92.5, G2: 98.0, A2: 110.0, B2: 123.47,
  C3: 130.81, Cs3: 138.59, D3: 146.83, E3: 164.81, F3: 174.61, Fs3: 185.0, G3: 196.0, A3: 220.0, Bb3: 233.08, B3: 246.94,
  C4: 261.63, Cs4: 277.18, D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.0, Gs4: 415.3, A4: 440.0, Bb4: 466.16, B4: 493.88,
  C5: 523.25, Cs5: 554.37, D5: 587.33, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, A5: 880.0, B5: 987.77,
};

const TRACKS: Record<MusicMode, TrackDef> = {
  // 1. MOSSVEIL VILLAGE — Sunlit Pastoral JRPG Town (Warm C/G major flute + harp arpeggio + cozy bass)
  village: {
    stepMs: 265,
    melodyWave: 'triangle',
    harmonyWave: 'sine',
    bassWave: 'triangle',
    melodyVol: 0.042,
    harmonyVol: 0.022,
    bassVol: 0.036,
    melody: [
      N.E4, null, N.G4, N.A4, N.C5, null, N.B4, N.A4,
      N.G4, null, N.E4, N.D4, N.E4, null, null, null,
      N.F4, null, N.A4, N.C5, N.D5, null, N.C5, N.A4,
      N.G4, null, N.E4, N.G4, N.D4, null, null, null,
    ],
    harmony: [
      N.C4, N.E4, N.G4, N.E4, N.A3, N.C4, N.E4, N.C4,
      N.G3, N.B3, N.D4, N.B3, N.C4, N.E4, N.G4, N.E4,
      N.F3, N.A3, N.C4, N.A3, N.D3, N.F3, N.A3, N.F3,
      N.G3, N.B3, N.D4, N.G4, N.G3, N.D4, N.B3, N.G3,
    ],
    bass: [
      N.C3, null, null, null, N.A2, null, null, null,
      N.G2, null, null, null, N.C3, null, N.G2, null,
      N.F2, null, null, null, N.D3, null, null, null,
      N.G2, null, null, null, N.G2, null, N.B2, null,
    ],
  },

  // 2. MOSSVEIL RUINS — Ancient Subterranean Flagstone Sanctum (Mysterious D-Dorian crystal arps + moody lead)
  dungeon_ruins: {
    stepMs: 245,
    melodyWave: 'square',
    harmonyWave: 'triangle',
    bassWave: 'triangle',
    melodyVol: 0.026,
    harmonyVol: 0.026,
    bassVol: 0.044,
    melody: [
      N.D4, null, N.F4, N.A4, N.G4, null, N.F4, N.E4,
      N.D4, null, null, N.C4, N.D4, null, null, null,
      N.A4, null, N.Bb4, N.A4, N.G4, null, N.F4, N.G4,
      N.E4, null, N.F4, N.E4, N.D4, null, null, null,
    ],
    harmony: [
      N.D3, N.A3, N.F4, N.A3, N.C3, N.G3, N.E4, N.G3,
      N.Bb3, N.F3, N.D4, N.F3, N.A3, N.E3, N.Cs4, N.E3,
      N.D3, N.A3, N.F4, N.A3, N.G3, N.D4, N.Bb3, N.D4,
      N.A3, N.E4, N.C4, N.E4, N.D3, N.A3, N.F3, N.A3,
    ],
    bass: [
      N.D3, null, N.D3, null, N.C3, null, N.C3, null,
      N.Bb3, null, null, N.G2, N.A2, null, null, null,
      N.D3, null, N.F3, null, N.G2, null, N.Bb3, null,
      N.A2, null, N.E3, null, N.D3, null, null, null,
    ],
    percussion: [
      'k', null, 'h', null, 'k', null, 'h', null,
      'k', null, 'h', null, 's', null, 'h', null,
      'k', null, 'h', null, 'k', null, 'h', null,
      'k', null, 's', null, 'k', null, 'h', null,
    ],
  },

  // 3. MISTY EMERALD DEEPWOOD — Enchanted Twilight Canopy (Distinct E-Aeolian / F#-minor mystical forest groove)
  dungeon_deepwood: {
    stepMs: 225,
    melodyWave: 'triangle',
    harmonyWave: 'sine',
    bassWave: 'sawtooth',
    melodyVol: 0.044,
    harmonyVol: 0.025,
    bassVol: 0.024,
    melody: [
      N.E4, N.Fs4, N.G4, null, N.B4, null, N.A4, N.G4,
      N.Fs4, null, N.D4, N.E4, N.Fs4, null, null, null,
      N.G4, N.A4, N.B4, null, N.D5, null, N.C5, N.B4,
      N.A4, null, N.Fs4, N.G4, N.E4, null, null, null,
    ],
    harmony: [
      N.E3, N.B3, N.G4, N.B3, N.C3, N.G3, N.E4, N.G3,
      N.D3, N.A3, N.Fs4, N.A3, N.B2, N.Fs3, N.D4, N.Fs3,
      N.E3, N.B3, N.G4, N.E4, N.G3, N.D4, N.B4, N.D4,
      N.A3, N.E4, N.C5, N.E4, N.B2, N.Fs3, N.B3, N.Fs3,
    ],
    bass: [
      N.E2, null, N.E3, null, N.C3, null, N.C3, null,
      N.D3, null, N.D3, null, N.B2, null, N.B2, null,
      N.E2, null, N.G2, null, N.G2, null, N.B2, null,
      N.A2, null, N.Fs2, null, N.E2, null, N.B2, null,
    ],
    percussion: [
      'k', null, 'h', 'h', 's', null, 'h', null,
      'k', null, 'h', null, 's', null, 'h', 'h',
      'k', null, 'h', 'h', 's', null, 'h', null,
      'k', 'k', 's', null, 'k', null, 'h', null,
    ],
  },

  // 4. BOSS FIGHT — Intense Driving JRPG Boss Battle (Fast 155 BPM E-Phrygian/Minor heroic urgency!)
  boss: {
    stepMs: 165,
    melodyWave: 'sawtooth',
    harmonyWave: 'square',
    bassWave: 'sawtooth',
    melodyVol: 0.032,
    harmonyVol: 0.018,
    bassVol: 0.034,
    melody: [
      N.E5, null, N.E5, N.F5, N.E5, N.D5, N.C5, N.B4,
      N.C5, null, N.D5, null, N.B4, null, N.Gs4, null,
      N.A4, N.B4, N.C5, N.D5, N.E5, null, N.G5, N.Fs5,
      N.E5, null, N.D5, N.C5, N.B4, null, null, null,
    ],
    harmony: [
      N.E4, N.B4, N.E4, N.B4, N.F4, N.C5, N.F4, N.C5,
      N.D4, N.A4, N.D4, N.A4, N.E4, N.Gs4, N.B4, N.Gs4,
      N.C4, N.G4, N.C4, N.G4, N.E4, N.B4, N.E4, N.B4,
      N.D4, N.A4, N.C4, N.G4, N.B3, N.Fs4, N.B3, N.Fs4,
    ],
    bass: [
      N.E2, N.E2, N.E3, N.E2, N.F2, N.F2, N.F3, N.F2,
      N.D3, N.D3, N.C3, N.C3, N.B2, N.B2, N.E2, N.B2,
      N.A2, N.A2, N.C3, N.C3, N.E2, N.E2, N.G2, N.Fs2,
      N.E2, N.E2, N.D3, N.C3, N.B2, N.B2, N.E2, null,
    ],
    percussion: [
      'k', 'h', 's', 'h', 'k', 'k', 's', 'h',
      'k', 'h', 's', 'h', 'k', 'h', 's', 's',
      'k', 'h', 's', 'h', 'k', 'k', 's', 'h',
      'k', 's', 'k', 's', 'k', 'h', 's', 's',
    ],
  },
};

/**
 * Multi-Voice 16-bit JRPG WebAudio Synth Engine:
 * - Distinct layered compositions (melody, arpeggio harmony, warm bass & crisp percussion)
 *   for Mossveil Village, Mossveil Ruins, Misty Emerald Deepwood, and intense Boss Fights!
 */
class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterFilter: BiquadFilterNode | null = null;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private currentMode: MusicMode = 'village';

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
      // Warm analog low-pass filter so chiptune voices sound rich and cozy, never harsh
      this.masterFilter = this.ctx.createBiquadFilter();
      this.masterFilter.type = 'lowpass';
      this.masterFilter.frequency.setValueAtTime(3400, this.ctx.currentTime);
      this.masterFilter.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
    this.restartBgmLoop();
  }

  public setMode(mode: MusicMode | 'dungeon'): void {
    const resolved: MusicMode = mode === 'dungeon' ? 'dungeon_ruins' : mode;
    if (this.currentMode === resolved && this.bgmTimer !== null) return;
    this.currentMode = resolved;
    this.bgmStep = 0;
    this.restartBgmLoop();
  }

  public startBgm(mode: MusicMode | 'dungeon'): void {
    this.setMode(mode);
  }

  private restartBgmLoop(): void {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    const track = TRACKS[this.currentMode];
    this.bgmTimer = window.setInterval(() => {
      const settings = gameStore.save.settings;
      if (!settings.musicEnabled || settings.masterVolume <= 0.01) return;
      if (!this.ctx || this.ctx.state !== 'running') return;
      this.playMusicStep(TRACKS[this.currentMode], settings.masterVolume);
    }, track.stepMs);
  }

  private playMusicVoice(
    freq: number,
    wave: OscillatorType,
    durSec: number,
    vol: number,
    detuneCents = 0
  ): void {
    if (!this.ctx || !this.masterFilter) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, now);
    if (detuneCents !== 0) osc.detune.setValueAtTime(detuneCents, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durSec);

    osc.connect(gain);
    gain.connect(this.masterFilter);
    osc.start(now);
    osc.stop(now + durSec + 0.03);
  }

  private playDrum(hit: 'k' | 's' | 'h', masterVol: number): void {
    if (!this.ctx || !this.masterFilter) return;
    const now = this.ctx.currentTime;
    if (hit === 'k') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(125, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.11);
      gain.gain.setValueAtTime(0.048 * masterVol, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      osc.connect(gain);
      gain.connect(this.masterFilter);
      osc.start(now);
      osc.stop(now + 0.13);
    } else {
      // Filtered noise burst for snare/hi-hat
      const len = Math.floor(this.ctx.sampleRate * (hit === 's' ? 0.09 : 0.035));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = hit === 's' ? 'bandpass' : 'highpass';
      filter.frequency.setValueAtTime(hit === 's' ? 1400 : 4800, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime((hit === 's' ? 0.032 : 0.015) * masterVol, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (hit === 's' ? 0.09 : 0.035));
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterFilter);
      src.start(now);
    }
  }

  private playMusicStep(track: TrackDef, masterVol: number): void {
    const idx = this.bgmStep % track.melody.length;
    this.bgmStep++;
    const stepSec = track.stepMs / 1000;

    const mNote = track.melody[idx];
    if (mNote) {
      this.playMusicVoice(mNote, track.melodyWave, stepSec * 1.65, track.melodyVol * masterVol, 3);
    }
    const hNote = track.harmony[idx];
    if (hNote) {
      this.playMusicVoice(hNote, track.harmonyWave, stepSec * 0.95, track.harmonyVol * masterVol, -4);
    }
    const bNote = track.bass[idx];
    if (bNote) {
      this.playMusicVoice(bNote, track.bassWave, stepSec * 1.4, track.bassVol * masterVol);
    }
    const drum = track.percussion?.[idx];
    if (drum) {
      this.playDrum(drum, masterVol);
    }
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
