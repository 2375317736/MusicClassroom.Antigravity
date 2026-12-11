import { describe, expect, it } from 'vitest';
import { getDefaultBuiltinScore } from '../data/testScores';
import {
  createInitialPracticeState,
  judgePianoInput,
} from './practiceEngine';

describe('practiceEngine v3', () => {
  const song = getDefaultBuiltinScore();

  it('builds a full 16-measure score with accompaniment harmonies and high-register phrases', () => {
    expect(song.totalMeasures).toBe(16);
    expect(song.totalBeats).toBe(64);
    expect(song.targetNotes.length).toBeGreaterThan(45);
    expect(song.targetNotes[0].accompanimentMidis.length).toBeGreaterThan(0);
    expect(song.targetNotes.some((n) => n.midi >= 74)).toBe(true);
    expect(song.targetNotes.some((n) => n.isBlackKey)).toBe(true);
  });

  it('ignores wrong keys without restarting and advances once the right key is pressed', () => {
    let state = createInitialPracticeState(song);
    const octave = song.defaultBaseOctave;

    // First note: E4 (64)
    const res1 = judgePianoInput(state, song, 64, octave, 100);
    expect(res1.outcome).toBe('correct');
    expect(res1.accompanimentMidis).toContain(45);
    state = res1.nextState;
    expect(state.currentNoteIndex).toBe(1);

    // Wrong note on 2nd target (expected A4 = 69, pressed G4 = 67) -> does NOT count and does NOT restart!
    const wrong = judgePianoInput(state, song, 67, octave, 200);
    expect(wrong.outcome).toBe('wrong_ignored');
    expect(wrong.nextState.phase).toBe('playing');
    expect(wrong.nextState.currentNoteIndex).toBe(1);
    expect(wrong.nextState.completedNoteIds).toHaveLength(1);
    expect(wrong.nextState.restartCount).toBe(0);

    // Pressing the right note (69) right after works immediately
    const res2 = judgePianoInput(wrong.nextState, song, 69, octave, 300);
    expect(res2.outcome).toBe('correct');
    expect(res2.nextState.currentNoteIndex).toBe(2);
    expect(res2.nextState.completedNoteIds).toHaveLength(2);
  });

  it('auto-shifts octave upward when reaching D5/E5 notes', () => {
    let state = createInitialPracticeState(song);
    let octave = song.defaultBaseOctave;

    for (let i = 0; i < song.targetNotes.length; i += 1) {
      const target = song.targetNotes[i];
      const res = judgePianoInput(state, song, target.midi, octave, 1000 + i);
      state = res.nextState;
      if (res.nextAdaptiveOctave !== undefined) {
        octave = res.nextAdaptiveOctave;
      }
      if (i + 1 < song.targetNotes.length && song.targetNotes[i + 1].midi === 74) {
        expect(octave).toBe(5);
      }
    }
    expect(state.phase).toBe('completed');
  });
});
