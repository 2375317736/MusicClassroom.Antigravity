import { describe, expect, it } from 'vitest';
import {
  clampBaseOctave,
  computeAdaptiveOctave,
  DEFAULT_BASE_OCTAVE,
  findMappingByKeyEvent,
  findMappingForMidi,
  getRequiredOctaveDelta,
  mappingToMidi,
  midiToPitchName,
} from './keyboardMap';

describe('keyboardMap', () => {
  it('maps home-row white keys and upper-row black keys in chromatic piano order', () => {
    const orderedCodes = [
      'KeyA',
      'KeyW',
      'KeyS',
      'KeyE',
      'KeyD',
      'KeyF',
      'KeyT',
      'KeyJ',
      'KeyI',
      'KeyK',
      'KeyO',
      'KeyL',
      'Semicolon',
    ];
    const midis = orderedCodes.map((code) => {
      const m = findMappingByKeyEvent(code);
      expect(m).toBeDefined();
      return mappingToMidi(m!, DEFAULT_BASE_OCTAVE);
    });
    expect(midis).toEqual([60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72]);
    expect(midiToPitchName(60)).toBe('C4');
    expect(midiToPitchName(66)).toBe('F♯4');
    expect(midiToPitchName(72)).toBe('C5');
  });

  it('auto-adapts octave when a target note goes above or below current span', () => {
    expect(computeAdaptiveOctave(64, 4)).toBe(4); // E4 stays in C4-C5
    expect(computeAdaptiveOctave(74, 4)).toBe(5); // D5 auto-shifts to C5-C6
    expect(computeAdaptiveOctave(57, 4)).toBe(3); // A3 auto-shifts to C3-C4
    expect(getRequiredOctaveDelta(74, 4)).toBe(1);
    expect(findMappingForMidi(74, 5)?.keyLabel).toBe('S');
    expect(clampBaseOctave(99)).toBe(6);
  });
});
