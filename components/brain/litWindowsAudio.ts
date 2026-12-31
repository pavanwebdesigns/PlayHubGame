import type { LitWindowsSettings } from '@/lib/brain/lit-windows-storage';

const STREAK_NOTES = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98];

const NIGHT_CHORDS: number[][] = [
  [130.81, 196.0, 246.94, 293.66],
  [110.0, 164.81, 220.0, 261.63],
  [146.83, 220.0, 261.63, 329.63],
  [98.0, 196.0, 246.94, 293.66],
];

export class LitWindowsAudio {
  private context: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private settings: LitWindowsSettings;
  private unlocked = false;
  private musicTimer: number | null = null;
  private chordIndex = 0;
  private paused = false;

  constructor(initialSettings: LitWindowsSettings) {
    this.settings = { ...initialSettings };
  }

  public unlock(): void {
    this.ensure();
    if (this.context?.state === 'suspended') void this.context.resume();
    this.unlocked = true;
    this.syncVolumes();
    if (this.settings.music && !this.paused) this.startAmbientLoop();
  }

  public applySettings(next: LitWindowsSettings): void {
    this.settings = { ...next };
    this.syncVolumes();
    if (!this.unlocked) return;
    if (this.settings.music && !this.paused) this.startAmbientLoop();
    else this.stopAmbientLoop();
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    this.syncVolumes();
    if (paused) this.stopAmbientLoop();
    else if (this.unlocked && this.settings.music) this.startAmbientLoop();
  }

  public playCorrectClick(streak: number): void {
    if (!this.settings.sound) return;
    this.unlock();
    const ctx = this.context;
    const dest = this.sfxGain;
    if (!ctx || !dest) return;

    const now = ctx.currentTime;
    const noteHz = STREAK_NOTES[Math.min(Math.max(0, streak - 1), STREAK_NOTES.length - 1)] ?? 523.25;

    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = 'triangle';
    clickOsc.frequency.setValueAtTime(1400, now);
    clickOsc.frequency.exponentialRampToValueAtTime(420, now + 0.022);
    clickGain.gain.setValueAtTime(0.14, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.026);
    clickOsc.connect(clickGain);
    clickGain.connect(dest);
    clickOsc.start(now);
    clickOsc.stop(now + 0.03);

    const toneOsc = ctx.createOscillator();
    const toneGain = ctx.createGain();
    toneOsc.type = 'sine';
    toneOsc.frequency.setValueAtTime(noteHz, now);
    toneGain.gain.setValueAtTime(0.001, now);
    toneGain.gain.linearRampToValueAtTime(0.22, now + 0.008);
    toneGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);
    toneOsc.connect(toneGain);
    toneGain.connect(dest);
    toneOsc.start(now);
    toneOsc.stop(now + 0.24);
  }

  public playWrongBuzz(): void {
    if (!this.settings.sound) return;
    this.unlock();
    const ctx = this.context;
    const dest = this.sfxGain;
    if (!ctx || !dest) return;

    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(290, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

    const oscA = ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscA.frequency.setValueAtTime(132, now);
    oscA.frequency.linearRampToValueAtTime(98, now + 0.18);

    const oscB = ctx.createOscillator();
    oscB.type = 'triangle';
    oscB.frequency.setValueAtTime(126, now);
    oscB.frequency.linearRampToValueAtTime(92, now + 0.18);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    oscA.start(now);
    oscB.start(now);
    oscA.stop(now + 0.2);
    oscB.stop(now + 0.2);
  }

  public playFloorLand(): void {
    if (!this.settings.sound) return;
    this.unlock();
    const ctx = this.context;
    const dest = this.sfxGain;
    if (!ctx || !dest) return;

    const now = ctx.currentTime;

    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(96, now);
    subOsc.frequency.exponentialRampToValueAtTime(36, now + 0.22);
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.36, now + 0.012);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    subOsc.connect(subGain);
    subGain.connect(dest);
    subOsc.start(now);
    subOsc.stop(now + 0.28);

    const bodyOsc = ctx.createOscillator();
    const bodyFilter = ctx.createBiquadFilter();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(145, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(52, now + 0.14);
    bodyFilter.type = 'lowpass';
    bodyFilter.frequency.setValueAtTime(180, now);
    bodyGain.gain.setValueAtTime(0.18, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    bodyOsc.connect(bodyFilter);
    bodyFilter.connect(bodyGain);
    bodyGain.connect(dest);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.18);
  }

  public playPerfectChime(): void {
    if (!this.settings.sound) return;
    this.unlock();
    const ctx = this.context;
    const dest = this.sfxGain;
    if (!ctx || !dest) return;

    const now = ctx.currentTime;
    const freqs = [523.25, 659.25, 783.99];
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.045;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.45);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(start);
      osc.stop(start + 0.48);
    });
  }

  public vibrate(ms: number): void {
    if (!this.settings.vibration) return;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(ms);
      }
    } catch {
      // Vibration is optional.
    }
  }

  public dispose(): void {
    this.stopAmbientLoop();
    void this.context?.close().catch(() => {});
    this.context = null;
    this.sfxGain = null;
    this.musicGain = null;
  }

  private ensure(): void {
    if (this.context) return;
    const Ctor = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    this.context = new Ctor();
    this.sfxGain = this.context.createGain();
    this.musicGain = this.context.createGain();
    this.sfxGain.connect(this.context.destination);
    this.musicGain.connect(this.context.destination);
    this.syncVolumes();
  }

  private syncVolumes(): void {
    if (this.sfxGain) this.sfxGain.gain.value = this.settings.sound ? 0.72 : 0;
    if (this.musicGain) {
      this.musicGain.gain.value = this.settings.music && !this.paused ? 0.24 : 0;
    }
  }

  private startAmbientLoop(): void {
    if (this.musicTimer !== null) return;
    this.scheduleAmbientChord();
    this.musicTimer = window.setInterval(() => {
      if (this.settings.music && !this.paused && !document.hidden) {
        this.scheduleAmbientChord();
      }
    }, 5200);
  }

  private stopAmbientLoop(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private scheduleAmbientChord(): void {
    const ctx = this.context;
    const dest = this.musicGain;
    if (!ctx || !dest || ctx.state !== 'running') return;

    const chord = NIGHT_CHORDS[this.chordIndex % NIGHT_CHORDS.length] ?? NIGHT_CHORDS[0]!;
    this.chordIndex += 1;
    const now = ctx.currentTime;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now);

    const chordGain = ctx.createGain();
    chordGain.gain.setValueAtTime(0.0005, now);
    chordGain.gain.linearRampToValueAtTime(0.12, now + 1.8);
    chordGain.gain.linearRampToValueAtTime(0.09, now + 3.6);
    chordGain.gain.exponentialRampToValueAtTime(0.0005, now + 5.8);

    filter.connect(chordGain);
    chordGain.connect(dest);

    for (const freq of chord) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.connect(filter);
      osc.start(now);
      osc.stop(now + 6.0);
    }
  }
}
