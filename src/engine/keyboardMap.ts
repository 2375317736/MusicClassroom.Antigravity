import type { PianoKeyMapping } from '../types/music';

/**
 * Confirmed QWERTY piano mapping:
 * - White keys (home row): Left A S D F (C D E F), Right J K L ; (G A B C')
 * - Black keys (upper row): W E (gap) T I O (C# D# F# G# A#)
 * - Octave shift: ArrowUp (+12 semitones), ArrowDown (-12 semitones)
 */
export const PIANO_KEY_MAPPINGS: readonly PianoKeyMapping[] = [
  { code: 'KeyA', keyLabel: 'A', semitoneOffset: 0, isBlack: false, hand: 'left', pitchClassLabel: 'C', solfegeLabel: 'do' },
  { code: 'KeyW', keyLabel: 'W', semitoneOffset: 1, isBlack: true, hand: 'left', pitchClassLabel: 'C♯', solfegeLabel: 'do♯' },
  { code: 'KeyS', keyLabel: 'S', semitoneOffset: 2, isBlack: false, hand: 'left', pitchClassLabel: 'D', solfegeLabel: 're' },
  { code: 'KeyE', keyLabel: 'E', semitoneOffset: 3, isBlack: true, hand: 'left', pitchClassLabel: 'D♯', solfegeLabel: 're♯' },
  { code: 'KeyD', keyLabel: 'D', semitoneOffset: 4, isBlack: false, hand: 'left', pitchClassLabel: 'E', solfegeLabel: 'mi' },
  { code: 'KeyF', keyLabel: 'F', semitoneOffset: 5, isBlack: false, hand: 'left', pitchClassLabel: 'F', solfegeLabel: 'fa' },
  { code: 'KeyT', keyLabel: 'T', semitoneOffset: 6, isBlack: true, hand: 'right', pitchClassLabel: 'F♯', solfegeLabel: 'fa♯' },
  { code: 'KeyJ', keyLabel: 'J', semitoneOffset: 7, isBlack: false, hand: 'right', pitchClassLabel: 'G', solfegeLabel: 'sol' },
  { code: 'KeyI', keyLabel: 'I', semitoneOffset: 8, isBlack: true, hand: 'right', pitchClassLabel: 'G♯', solfegeLabel: 'sol♯' },
  { code: 'KeyK', keyLabel: 'K', semitoneOffset: 9, isBlack: false, hand: 'right', pitchClassLabel: 'A', solfegeLabel: 'la' },
  { code: 'KeyO', keyLabel: 'O', semitoneOffset: 10, isBlack: true, hand: 'right', pitchClassLabel: 'A♯', solfegeLabel: 'la♯' },
  { code: 'KeyL', keyLabel: 'L', semitoneOffset: 11, isBlack: false, hand: 'right', pitchClassLabel: 'B', solfegeLabel: 'si' },
  { code: 'Semicolon', keyLabel: ';', semitoneOffset: 12, isBlack: false, hand: 'right', pitchClassLabel: 'C′', solfegeLabel: '高音 do' },
] as const;

export const MIN_BASE_OCTAVE = 2; // C2 (MIDI 36)
export const MAX_BASE_OCTAVE = 6; // C6 (MIDI 84)
export const DEFAULT_BASE_OCTAVE = 4; // C4 (MIDI 60, Middle C)

const NOTE_NAMES_SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'] as const;
const SOLFEGE_NAMES = ['do', 'do♯', 're', 're♯', 'mi', 'fa', 'fa♯', 'sol', 'sol♯', 'la', 'la♯', 'si'] as const;
const BLACK_PITCH_CLASSES = new Set([1, 3, 6, 8, 10]);

/** Base MIDI number for C of a given octave (e.g., octave 4 -> C4 = 60). */
export function getBaseMidiForOctave(baseOctave: number): number {
  return (baseOctave + 1) * 12;
}

/** Clamp base octave within supported piano range. */
export function clampBaseOctave(octave: number): number {
  return Math.max(MIN_BASE_OCTAVE, Math.min(MAX_BASE_OCTAVE, octave));
}

/** Convert KeyboardEvent.code (or fallback key character) into PianoKeyMapping. */
export function findMappingByKeyEvent(code: string, key?: string): PianoKeyMapping | undefined {
  const byCode = PIANO_KEY_MAPPINGS.find((m) => m.code === code);
  if (byCode) return byCode;
  if (!key) return undefined;
  const upper = key.toUpperCase();
  return PIANO_KEY_MAPPINGS.find((m) => m.keyLabel === upper || (key === '；' && m.code === 'Semicolon'));
}

/** Compute exact MIDI note number for a mapping at the given base octave. */
export function mappingToMidi(mapping: PianoKeyMapping, baseOctave: number): number {
  return getBaseMidiForOctave(baseOctave) + mapping.semitoneOffset;
}

/** Find which keyboard mapping corresponds to a target MIDI note within the current baseOctave. */
export function findMappingForMidi(midi: number, baseOctave: number): PianoKeyMapping | undefined {
  const offset = midi - getBaseMidiForOctave(baseOctave);
  return PIANO_KEY_MAPPINGS.find((m) => m.semitoneOffset === offset);
}

/**
 * Determine whether the learner needs to shift octave (↑ or ↓) so the target MIDI fits
 * inside the current 13-key span (0..12 semitones from base C).
 * Returns 0 if already reachable, +1/+2 if higher, -1/-2 if lower.
 */
export function getRequiredOctaveDelta(midi: number, baseOctave: number): number {
  const baseMidi = getBaseMidiForOctave(baseOctave);
  if (midi >= baseMidi && midi <= baseMidi + 12) {
    return 0;
  }
  if (midi > baseMidi + 12) {
    return Math.ceil((midi - (baseMidi + 12)) / 12);
  }
  return -Math.ceil((baseMidi - midi) / 12);
}

/**
 * Automatically choose a comfortable base octave so `midi` is always reachable
 * on the 13-key layout (preferring keeping the current octave if already in range).
 */
export function computeAdaptiveOctave(midi: number, currentOctave: number): number {
  const delta = getRequiredOctaveDelta(midi, currentOctave);
  if (delta === 0) return currentOctave;
  return clampBaseOctave(currentOctave + delta);
}

export function isBlackMidi(midi: number): boolean {
  return BLACK_PITCH_CLASSES.has(((midi % 12) + 12) % 12);
}

export function midiToPitchName(midi: number): string {
  const pc = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  return `${NOTE_NAMES_SHARP[pc]}${octave}`;
}

export function midiToSolfege(midi: number): string {
  const pc = ((midi % 12) + 12) % 12;
  return SOLFEGE_NAMES[pc];
}

export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}
