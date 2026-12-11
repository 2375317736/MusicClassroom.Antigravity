import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { pianoSynth } from './audio/pianoSynth';
import { FloatingControlPill } from './components/FloatingControlPill';
import { ImportGuideModal } from './components/ImportGuideModal';
import { PianoKeyboard } from './components/PianoKeyboard';
import { ScoreStage } from './components/ScoreStage';
import { getDefaultBuiltinScore } from './data/testScores';
import {
  clampBaseOctave,
  computeAdaptiveOctave,
  findMappingByKeyEvent,
  mappingToMidi,
} from './engine/keyboardMap';
import { extractMusicXmlFromBuffer, parseMusicXmlScore } from './engine/musicXmlParser';
import {
  createInitialPracticeState,
  getCurrentTargetNote,
  judgePianoInput,
  PracticeState,
} from './engine/practiceEngine';
import {
  clearImportedScore,
  loadImportedScore,
  saveImportedScore,
} from './engine/scoreStorage';
import type { ScoreSongDefinition } from './types/music';

const RATE_OPTIONS = [0.5, 0.75, 1.0] as const;

export const App: React.FC = () => {
  const [song, setSong] = useState<ScoreSongDefinition>(() => {
    const saved = loadImportedScore();
    if (saved) {
      try {
        return parseMusicXmlScore(saved.musicXml, {
          id: saved.id,
          isUserImported: true,
        });
      } catch {
        clearImportedScore();
      }
    }
    return getDefaultBuiltinScore();
  });

  const [practiceState, setPracticeState] = useState<PracticeState>(() =>
    createInitialPracticeState(song),
  );
  const [baseOctave, setBaseOctave] = useState<number>(() => {
    const firstMidi = song.targetNotes[0]?.midi;
    return firstMidi !== undefined
      ? computeAdaptiveOctave(firstMidi, song.defaultBaseOctave)
      : song.defaultBaseOctave;
  });
  const [playbackRate, setPlaybackRate] = useState<number>(0.85);
  const [metronomeSound, setMetronomeSound] = useState<boolean>(true);
  const [pressedMidis, setPressedMidis] = useState<Set<number>>(new Set());
  const [transientWrongMidi, setTransientWrongMidi] = useState<number | undefined>(undefined);
  const [blackKeysUnlocked, setBlackKeysUnlocked] = useState<boolean>(false);
  const [keyboardOpen, setKeyboardOpen] = useState<boolean>(false);
  const [importGuideOpen, setImportGuideOpen] = useState<boolean>(false);
  const [mascotBobPhase, setMascotBobPhase] = useState<number>(0);
  const [toastVisible, setToastVisible] = useState<boolean>(false);

  const stateRef = useRef(practiceState);
  stateRef.current = practiceState;
  const wrongFlashTimerRef = useRef<number | undefined>(undefined);
  const toastTimerRef = useRef<number | undefined>(undefined);
  const lastMetronomeBeatRef = useRef<number>(-1);

  const showToastBriefly = useCallback((durationMs = 2400) => {
    window.clearTimeout(toastTimerRef.current);
    setToastVisible(true);
    if (durationMs > 0) {
      toastTimerRef.current = window.setTimeout(() => {
        setToastVisible(false);
      }, durationMs);
    }
  }, []);

  const loadSongIntoSession = useCallback((nextSong: ScoreSongDefinition) => {
    window.clearTimeout(wrongFlashTimerRef.current);
    setTransientWrongMidi(undefined);
    setSong(nextSong);
    const firstMidi = nextSong.targetNotes[0]?.midi;
    const initOctave =
      firstMidi !== undefined
        ? computeAdaptiveOctave(firstMidi, nextSong.defaultBaseOctave)
        : nextSong.defaultBaseOctave;
    setBaseOctave(initOctave);
    setBlackKeysUnlocked(Boolean(nextSong.targetNotes[0]?.isBlackKey));
    setPracticeState(createInitialPracticeState(nextSong));
  }, []);

  const handleImportFile = useCallback(
    async (file: File) => {
      try {
        const buffer = await file.arrayBuffer();
        const xml = await extractMusicXmlFromBuffer(buffer, file.name);
        const parsed = parseMusicXmlScore(xml, {
          id: `imported-${Date.now()}`,
          isUserImported: true,
        });
        if (parsed.targetNotes.length === 0) {
          throw new Error('该乐谱未包含可识别的音符');
        }
        saveImportedScore({
          id: parsed.id,
          fileName: file.name,
          musicXml: xml,
          savedAt: Date.now(),
        });
        loadSongIntoSession(parsed);
        showToastBriefly(2800);
      } catch (err) {
        setPracticeState((prev) => ({
          ...prev,
          feedback: {
            type: 'error',
            message: err instanceof Error ? err.message : '乐谱读取未能成功，请确认文件完整。',
            timestamp: Date.now(),
          },
        }));
        showToastBriefly(3200);
      }
    },
    [loadSongIntoSession, showToastBriefly],
  );

  const handleResetToBuiltin = useCallback(() => {
    clearImportedScore();
    loadSongIntoSession(getDefaultBuiltinScore());
  }, [loadSongIntoSession]);

  const activeTarget = getCurrentTargetNote(practiceState, song);
  useEffect(() => {
    if (activeTarget?.isBlackKey) {
      setBlackKeysUnlocked(true);
    }
  }, [activeTarget]);

  // Rhythmic Gemini star bounce while waiting for learner's keypress
  useEffect(() => {
    if (practiceState.phase === 'listening' || practiceState.phase === 'completed') return;
    let rafId = 0;
    const start = performance.now();
    const beatMs = 60000 / (song.bpm * playbackRate);
    lastMetronomeBeatRef.current = -1;

    const loop = (now: number) => {
      const elapsedBeats = (now - start) / beatMs;
      const wholeBeat = Math.floor(elapsedBeats);
      if (wholeBeat > lastMetronomeBeatRef.current) {
        lastMetronomeBeatRef.current = wholeBeat;
        if (metronomeSound && practiceState.phase === 'playing') {
          pianoSynth.playMetronomeTick(wholeBeat % song.beatsPerMeasure === 0);
        }
      }
      setMascotBobPhase(elapsedBeats);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [practiceState.phase, song.bpm, song.beatsPerMeasure, playbackRate, metronomeSound]);

  // Listen Preview Mode
  useEffect(() => {
    if (practiceState.phase !== 'listening') return;

    let rafId = 0;
    let lastTs = performance.now();
    let playedIdx = 0;
    let beatCursor = 0;

    const tick = (now: number) => {
      const deltaMs = Math.min(80, now - lastTs);
      lastTs = now;
      const beatDurationMs = 60000 / (song.bpm * playbackRate);
      beatCursor += deltaMs / beatDurationMs;

      while (
        playedIdx < song.soundEvents.length &&
        song.soundEvents[playedIdx].beatStart <= beatCursor
      ) {
        const ev = song.soundEvents[playedIdx];
        const sec = Math.max(0.35, (ev.durationBeats * beatDurationMs) / 1000);
        pianoSynth.playPianoNote(ev.midi, sec, ev.staff === 1 ? 0.28 : 0.11);
        playedIdx += 1;
      }

      setPracticeState((prev) => ({
        ...prev,
        currentBeat: Math.min(song.totalBeats, beatCursor),
      }));

      if (beatCursor >= song.totalBeats) {
        setPracticeState(createInitialPracticeState(song));
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [practiceState.phase, song, playbackRate]);

  // Unified piano input handler: wrong key does NOT count and does NOT restart
  const triggerMidiInput = useCallback(
    (midi: number) => {
      setPressedMidis((prev) => {
        const next = new Set(prev);
        next.add(midi);
        return next;
      });
      window.setTimeout(() => {
        setPressedMidis((prev) => {
          const next = new Set(prev);
          next.delete(midi);
          return next;
        });
      }, 170);

      const res = judgePianoInput(stateRef.current, song, midi, baseOctave, Date.now());
      setPracticeState(res.nextState);

      if (res.outcome === 'correct' || res.outcome === 'completed') {
        window.clearTimeout(wrongFlashTimerRef.current);
        setTransientWrongMidi(undefined);
        pianoSynth.playMelodyWithAccompaniment(midi, res.accompanimentMidis);
        if (res.nextAdaptiveOctave !== undefined && res.nextAdaptiveOctave !== baseOctave) {
          setBaseOctave(res.nextAdaptiveOctave);
          showToastBriefly(2400);
        }
        if (res.outcome === 'completed') {
          showToastBriefly(0);
        }
      } else if (res.outcome === 'wrong_ignored') {
        // Brief gentle flash only; does not count or restart, waits for right key
        setTransientWrongMidi(midi);
        window.clearTimeout(wrongFlashTimerRef.current);
        wrongFlashTimerRef.current = window.setTimeout(() => {
          setTransientWrongMidi(undefined);
        }, 260);
        showToastBriefly(1800);
      }
    },
    [song, baseOctave, showToastBriefly],
  );

  // Global keyboard listener
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setBaseOctave((o) => clampBaseOctave(o + 1));
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setBaseOctave((o) => clampBaseOctave(o - 1));
        return;
      }

      const mapping = findMappingByKeyEvent(e.code, e.key);
      if (!mapping) return;

      e.preventDefault();
      if (mapping.isBlack) setBlackKeysUnlocked(true);
      const midi = mappingToMidi(mapping, baseOctave);
      triggerMidiInput(midi);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [baseOctave, triggerMidiInput]);

  const handleToggleListen = useCallback(() => {
    window.clearTimeout(wrongFlashTimerRef.current);
    setTransientWrongMidi(undefined);
    setPracticeState((prev) => {
      if (prev.phase === 'listening') {
        return createInitialPracticeState(song);
      }
      return {
        ...createInitialPracticeState(song),
        phase: 'listening',
        currentBeat: 0,
      };
    });
  }, [song]);

  const handleRestart = useCallback(() => {
    window.clearTimeout(wrongFlashTimerRef.current);
    setTransientWrongMidi(undefined);
    const firstMidi = song.targetNotes[0]?.midi;
    if (firstMidi !== undefined) {
      setBaseOctave(computeAdaptiveOctave(firstMidi, song.defaultBaseOctave));
    }
    setPracticeState((prev) => ({
      ...createInitialPracticeState(song),
      restartCount: prev.restartCount + 1,
      furthestNoteIndex: prev.furthestNoteIndex,
    }));
  }, [song]);

  const handleCycleRate = useCallback(() => {
    setPlaybackRate((prev) => {
      const idx = RATE_OPTIONS.findIndex((r) => Math.abs(r - prev) < 0.05);
      return RATE_OPTIONS[(idx + 1) % RATE_OPTIONS.length];
    });
  }, []);

  const toastClass = useMemo(() => {
    if (practiceState.feedback.type === 'error') return 'error';
    if (practiceState.feedback.type === 'completed') return 'completed';
    return '';
  }, [practiceState.feedback.type]);

  return (
    <div className="paper-desk">
      {(toastVisible || practiceState.phase === 'completed') && (
        <div className={`floating-toast ${toastClass}`} role="status" data-testid="feedback-banner">
          {practiceState.feedback.message}
        </div>
      )}

      <FloatingControlPill
        completedCount={practiceState.completedNoteIds.length}
        totalCount={song.targetNotes.length}
        phase={practiceState.phase}
        playbackRate={playbackRate}
        metronomeSound={metronomeSound}
        isUserImported={Boolean(song.isUserImported)}
        keyboardOpen={keyboardOpen}
        onImportFile={(file) => void handleImportFile(file)}
        onResetToBuiltin={handleResetToBuiltin}
        onToggleListen={handleToggleListen}
        onToggleMetronome={() => setMetronomeSound((v) => !v)}
        onRestart={handleRestart}
        onCycleRate={handleCycleRate}
        onToggleKeyboard={() => setKeyboardOpen((v) => !v)}
        onOpenSongDialog={() => setImportGuideOpen(true)}
      />

      <ScoreStage
        song={song}
        phase={practiceState.phase}
        currentNoteIndex={practiceState.currentNoteIndex}
        currentBeat={practiceState.currentBeat}
        mascotBobPhase={mascotBobPhase}
        completedNoteIds={practiceState.completedNoteIds}
        baseOctave={baseOctave}
        isError={transientWrongMidi !== undefined}
        onPlaySampleNote={(midi) => pianoSynth.playPianoNote(midi)}
        onDropScoreFile={(file) => void handleImportFile(file)}
      />

      <PianoKeyboard
        baseOctave={baseOctave}
        targetMidi={
          practiceState.phase === 'completed' || practiceState.phase === 'listening'
            ? undefined
            : activeTarget?.midi
        }
        pressedMidis={pressedMidis}
        wrongMidi={transientWrongMidi}
        blackKeysUnlocked={blackKeysUnlocked}
        isOpen={keyboardOpen}
        onToggleOpen={() => setKeyboardOpen((v) => !v)}
        onVirtualKeyPress={triggerMidiInput}
      />

      <ImportGuideModal
        open={importGuideOpen}
        onClose={() => setImportGuideOpen(false)}
        onTriggerFilePicker={() => {
          const input = document.querySelector<HTMLInputElement>('[data-testid="score-file-input"]');
          input?.click();
        }}
      />
    </div>
  );
};
