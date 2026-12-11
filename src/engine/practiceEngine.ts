import { computeAdaptiveOctave, midiToPitchName } from './keyboardMap';
import type { PracticeFeedback, PracticePhase, ScoreSongDefinition, TargetNoteEvent } from '../types/music';

export interface PracticeState {
  songId: string;
  phase: PracticePhase;
  /** Index into song.targetNotes for the next expected note */
  currentNoteIndex: number;
  /** Current continuous beat position (0 .. totalBeats) */
  currentBeat: number;
  /** IDs of notes successfully played in this run */
  completedNoteIds: string[];
  /** Number of manual restarts triggered so far */
  restartCount: number;
  /** Best note index reached in this session */
  furthestNoteIndex: number;
  /** Latest UI feedback */
  feedback: PracticeFeedback;
}

export interface KeyJudgeResult {
  nextState: PracticeState;
  outcome: 'correct' | 'completed' | 'wrong_ignored' | 'ignored';
  playedMidi?: number;
  accompanimentMidis: number[];
  nextAdaptiveOctave?: number;
}

export function createInitialPracticeState(song: ScoreSongDefinition): PracticeState {
  const firstNote = song.targetNotes[0];
  return {
    songId: song.id,
    phase: 'ready',
    currentNoteIndex: 0,
    currentBeat: firstNote ? firstNote.beatStart : 0,
    completedNoteIds: [],
    restartCount: 0,
    furthestNoteIndex: 0,
    feedback: {
      type: 'neutral',
      message: firstNote
        ? `首音为 ${firstNote.pitchName}（${firstNote.solfege}），落指即可起奏。`
        : '手稿已展开。',
      timestamp: 0,
    },
  };
}

export function restartPracticeState(
  prev: PracticeState,
  song: ScoreSongDefinition,
  reasonMessage: string,
  nowMs: number,
): PracticeState {
  const firstNote = song.targetNotes[0];
  return {
    songId: song.id,
    phase: 'ready',
    currentNoteIndex: 0,
    currentBeat: firstNote ? firstNote.beatStart : 0,
    completedNoteIds: [],
    restartCount: prev.restartCount + 1,
    furthestNoteIndex: prev.furthestNoteIndex,
    feedback: {
      type: 'info',
      message: reasonMessage,
      timestamp: nowMs,
    },
  };
}

export function getCurrentTargetNote(
  state: PracticeState,
  song: ScoreSongDefinition,
): TargetNoteEvent | undefined {
  return song.targetNotes[state.currentNoteIndex];
}

/**
 * Judge a piano key press (MIDI pitch) against the active target note.
 * Confirmed rule: wrong key presses do NOT restart the song and do NOT count;
 * the score stays at the current note until the right key is pressed.
 */
export function judgePianoInput(
  state: PracticeState,
  song: ScoreSongDefinition,
  pressedMidi: number,
  currentBaseOctave: number,
  nowMs: number,
): KeyJudgeResult {
  if (state.phase === 'completed' || state.phase === 'listening') {
    return { nextState: state, outcome: 'ignored', accompanimentMidis: [] };
  }

  const target = getCurrentTargetNote(state, song);
  if (!target) {
    return { nextState: state, outcome: 'ignored', accompanimentMidis: [] };
  }

  if (pressedMidi === target.midi) {
    const nextIndex = state.currentNoteIndex + 1;
    const completedNoteIds = [...state.completedNoteIds, target.id];
    const furthestNoteIndex = Math.max(state.furthestNoteIndex, nextIndex);
    const isFinished = nextIndex >= song.targetNotes.length;

    if (isFinished) {
      return {
        outcome: 'completed',
        playedMidi: pressedMidi,
        accompanimentMidis: target.accompanimentMidis,
        nextState: {
          ...state,
          phase: 'completed',
          currentNoteIndex: nextIndex,
          currentBeat: song.totalBeats,
          completedNoteIds,
          furthestNoteIndex,
          feedback: {
            type: 'completed',
            message: `《${song.title}》终章已毕，全曲 ${song.targetNotes.length} 音悉数弹成。`,
            timestamp: nowMs,
          },
        },
      };
    }

    const nextTarget = song.targetNotes[nextIndex];
    const nextAdaptiveOctave = computeAdaptiveOctave(nextTarget.midi, currentBaseOctave);
    const octaveChanged = nextAdaptiveOctave !== currentBaseOctave;

    return {
      outcome: 'correct',
      playedMidi: pressedMidi,
      accompanimentMidis: target.accompanimentMidis,
      nextAdaptiveOctave,
      nextState: {
        ...state,
        phase: 'playing',
        currentNoteIndex: nextIndex,
        currentBeat: nextTarget.beatStart,
        completedNoteIds,
        furthestNoteIndex,
        feedback: {
          type: 'success',
          message: octaveChanged
            ? `音域顺移至 C${nextAdaptiveOctave}–C${nextAdaptiveOctave + 1}`
            : `${target.pitchName} · ${target.solfege}`,
          timestamp: nowMs,
        },
      },
    };
  }

  // Wrong pitch: ignored (does not count, does not restart; stays patiently on current note)
  const pressedName = midiToPitchName(pressedMidi);
  return {
    outcome: 'wrong_ignored',
    playedMidi: pressedMidi,
    accompanimentMidis: [],
    nextState: {
      ...state,
      feedback: {
        type: 'neutral',
        wrongMidi: pressedMidi,
        expectedMidi: target.midi,
        message: `落指为 ${pressedName}，此刻应按 ${target.pitchName}（${target.solfege}）。`,
        timestamp: nowMs,
      },
    },
  };
}
