export type HandSide = 'left' | 'right';

export interface PianoKeyMapping {
  /** KeyboardEvent.code (e.g. 'KeyA', 'Semicolon') */
  code: string;
  /** Human-readable key label shown on screen (e.g. 'A', ';') */
  keyLabel: string;
  /** Semitone offset relative to base C (0..12) */
  semitoneOffset: number;
  /** Whether this is a black key */
  isBlack: boolean;
  /** Suggested hand for white keys */
  hand: HandSide;
  /** Base note name without octave (e.g. 'C', 'C♯') */
  pitchClassLabel: string;
  /** Beginner-friendly solfege label (e.g. 'do', '高音 do') */
  solfegeLabel: string;
}

export interface TargetNoteEvent {
  /** Unique deterministic ID matching score measure/beat/index */
  id: string;
  /** Measure index (0-based) */
  measureIndex: number;
  /** Measure number (1-based) */
  measureNumber: number;
  /** Beat start within the measure (0-based quarter-note beats) */
  beatInMeasureStart: number;
  /** Beat start in whole-score quarter-note beats (0-based) */
  beatStart: number;
  /** Duration in quarter-note beats */
  durationBeats: number;
  /** Target MIDI note number (e.g. 60 = C4) */
  midi: number;
  /** Written pitch label (e.g. 'C4', 'F♯4') */
  pitchName: string;
  /** Solfege label (e.g. 'do', 'fa♯') */
  solfege: string;
  /** Staff index in MusicXML (1 = treble, 2 = bass) */
  staff: 1 | 2;
  /** Whether this note requires a black key */
  isBlackKey: boolean;
  /** Soft accompaniment / bass chord MIDI notes sounding with this melody beat */
  accompanimentMidis: number[];
  /** Optional short just-in-time teaching hint shown when this note becomes active */
  inlineHint?: string;
}

export interface ScoreSoundEvent {
  beatStart: number;
  durationBeats: number;
  midi: number;
  staff: 1 | 2;
}

export interface BeatAnchor {
  /** Integer beat index across the whole song (0, 1, 2, ...) */
  beatIndex: number;
  /** 1-based measure number */
  measureNumber: number;
  /** 1-based beat within the measure */
  beatInMeasure: number;
  /** Whether this beat is a rest in the practice melody */
  isRest: boolean;
  /** Target note active or starting on this beat, if any */
  noteId?: string;
  /** Short mascot bubble hint for this beat */
  bubbleText?: string;
}

export interface ScoreSongDefinition {
  id: string;
  title: string;
  subtitle: string;
  composer: string;
  copyrightNotice: string;
  bpm: number;
  beatsPerMeasure: number;
  beatUnit: number;
  totalMeasures: number;
  totalBeats: number;
  defaultBaseOctave: number;
  musicXml: string;
  isUserImported?: boolean;
  /** Notes in treble (or selected voice) that the learner actively plays */
  targetNotes: TargetNoteEvent[];
  /** Full sound events for Listen Preview playback */
  soundEvents: ScoreSoundEvent[];
  /** Beat-by-beat timeline for the mascot visual metronome */
  beatAnchors: BeatAnchor[];
}

export type TeachingElementKind =
  | 'note'
  | 'trebleClef'
  | 'bassClef'
  | 'timeSignature'
  | 'keySignature'
  | 'staffLines'
  | 'tempoMark'
  | 'titleComposer'
  | 'rest'
  | 'accidental';

export interface TeachingCardData {
  id: string;
  kind: TeachingElementKind;
  title: string;
  badge: string;
  /** Basic layer: plain language "what is it & why it matters here" */
  basicSummary: string;
  basicActionTip: string;
  /** Deep layer: expanded on user click */
  deepPrinciple: string;
  deepMemoryTip: string;
  /** Optional MIDI note to highlight on the piano keyboard */
  relatedMidi?: number;
  /** Anchor position relative to score viewport container */
  anchorX: number;
  anchorY: number;
}

export type PracticePhase = 'ready' | 'playing' | 'listening' | 'error_restarting' | 'completed';

export interface PracticeFeedback {
  type: 'neutral' | 'success' | 'error' | 'info' | 'completed';
  message: string;
  wrongMidi?: number;
  expectedMidi?: number;
  timestamp: number;
}
