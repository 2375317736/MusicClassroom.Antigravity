import { midiToFrequency } from '../engine/keyboardMap';

/**
 * Lightweight, zero-dependency Web Audio API piano & harmonic accompaniment synthesizer.
 */
class PianoSynth {
  private ctx: AudioContext | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public playPianoNote(midi: number, durationSec = 1.05, gainLevel = 0.28): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const freq = midiToFrequency(midi);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(gainLevel, now + 0.014);
    masterGain.gain.exponentialRampToValueAtTime(gainLevel * 0.45, now + 0.2);
    masterGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);

    const harmonicGain = ctx.createGain();
    harmonicGain.gain.setValueAtTime(0.2, now);
    harmonicGain.gain.exponentialRampToValueAtTime(0.025, now + 0.38);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(4600, freq * 5.5), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(600, freq * 1.8), now + durationSec);

    osc1.connect(filter);
    osc2.connect(harmonicGain);
    harmonicGain.connect(filter);
    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + durationSec + 0.04);
    osc2.stop(now + durationSec + 0.04);
  }

  /**
   * Play the user's melody note crisply while layering soft piano accompaniment chords.
   */
  public playMelodyWithAccompaniment(
    melodyMidi: number,
    accompanimentMidis: readonly number[],
    melodyDurationSec = 1.15,
  ): void {
    this.playPianoNote(melodyMidi, melodyDurationSec, 0.3);
    if (accompanimentMidis.length === 0) return;

    const perVoiceGain = Math.min(0.11, 0.24 / Math.max(1, accompanimentMidis.length));
    accompanimentMidis.forEach((m, idx) => {
      // Tiny micro-arpeggio offset (12ms) makes chords sound warm & natural like a real piano
      window.setTimeout(() => {
        this.playPianoNote(m, 1.35, perVoiceGain);
      }, idx * 12);
    });
  }

  public playGentleRestartCue(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(330, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.18);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.1, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playMetronomeTick(isDownbeat: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(isDownbeat ? 980 : 720, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(isDownbeat ? 0.075 : 0.04, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }
}

export const pianoSynth = new PianoSynth();
