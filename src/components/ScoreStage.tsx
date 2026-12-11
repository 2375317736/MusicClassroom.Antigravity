import React, { useEffect, useMemo, useRef, useState } from 'react';
import { OpenSheetMusicDisplay, VexFlowGraphicalNote } from 'opensheetmusicdisplay';
import { buildNoteTeachingCard, buildStaticTeachingCard } from '../engine/teachingContent';
import type {
  PracticePhase,
  ScoreSongDefinition,
  TeachingCardData,
} from '../types/music';
import { MascotGuide } from './MascotGuide';
import { TeachingPopover } from './TeachingPopover';

interface ScoreStageProps {
  song: ScoreSongDefinition;
  phase: PracticePhase;
  currentNoteIndex: number;
  currentBeat: number;
  mascotBobPhase: number;
  completedNoteIds: readonly string[];
  baseOctave: number;
  isError: boolean;
  onPlaySampleNote: (midi: number) => void;
  onDropScoreFile: (file: File) => void;
}

interface Point2D {
  x: number;
  y: number;
}

interface NoteGraphicBinding {
  noteId: string;
  gNote: VexFlowGraphicalNote;
  noteheadPos: Point2D;
  staffTopY: number;
}

const NOTE_COLOR_OPTIONS = {
  applyToNoteheads: true,
  applyToStem: true,
  applyToFlag: true,
  applyToModifiers: true,
  applyToLedgerLines: true,
};

function getOsmdNoteMidi(gn: {
  sourceNote?: { Pitch?: { Octave: number; FundamentalNote: number; AccidentalHalfTones: number } };
}): number | null {
  const pitch = gn.sourceNote?.Pitch;
  if (!pitch) return null;
  return (pitch.Octave + 4) * 12 + pitch.FundamentalNote + pitch.AccidentalHalfTones;
}

export const ScoreStage: React.FC<ScoreStageProps> = ({
  song,
  phase,
  currentNoteIndex,
  currentBeat,
  mascotBobPhase,
  completedNoteIds,
  baseOctave,
  isError,
  onPlaySampleNote,
  onDropScoreFile,
}) => {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const osmdHostRef = useRef<HTMLDivElement | null>(null);
  const osmdInstanceRef = useRef<OpenSheetMusicDisplay | null>(null);

  const [bindings, setBindings] = useState<Map<string, NoteGraphicBinding>>(new Map());
  const [beatCoords, setBeatCoords] = useState<Point2D[]>([]);
  const [sheetWidth, setSheetWidth] = useState(1060);
  const [teachingCard, setTeachingCard] = useState<TeachingCardData | null>(null);
  const [renderVersion, setRenderVersion] = useState(0);
  const [isDragOver, setIsDragOver] = useState(false);

  useEffect(() => {
    setTeachingCard(null);
  }, [song.id]);

  // Render full multi-system MusicXML onto antique parchment sheet
  useEffect(() => {
    const host = osmdHostRef.current;
    const sheet = sheetRef.current;
    if (!host || !sheet) return;

    let cancelled = false;
    host.innerHTML = '';

    const osmd = new OpenSheetMusicDisplay(host, {
      autoResize: false,
      backend: 'svg',
      drawTitle: true,
      drawSubtitle: true,
      drawComposer: true,
      drawPartNames: false,
      disableCursor: true,
      drawingParameters: 'default',
      defaultFontFamily: 'Georgia, "Noto Serif SC", "Songti SC", serif',
      defaultColorNotehead: '#1c1917',
      defaultColorRest: '#292524',
      defaultColorStem: '#1c1917',
      defaultColorTitle: '#1c1917',
    });
    osmd.Zoom = 1.12;
    osmdInstanceRef.current = osmd;

    const extractLayout = () => {
      if (cancelled || !osmd.GraphicSheet) return;
      const sheetRect = sheet.getBoundingClientRect();
      setSheetWidth(sheet.clientWidth || 1060);

      const toLocal = (rect: DOMRect): Point2D => ({
        x: rect.left - sheetRect.left + rect.width / 2,
        y: rect.top - sheetRect.top + rect.height / 2,
      });

      const targetLookup = new Map<string, (typeof song.targetNotes)[number]>();
      for (const tn of song.targetNotes) {
        const key = `${tn.measureIndex}:${Math.round(tn.beatInMeasureStart * 100)}:${tn.midi}`;
        targetLookup.set(key, tn);
      }

      const nextBindings = new Map<string, NoteGraphicBinding>();
      const beatPointMap = new Map<number, Point2D>();

      const svgRoot = host.querySelector('svg');
      const measureList = osmd.GraphicSheet.MeasureList;

      for (let mIdx = 0; mIdx < measureList.length; mIdx += 1) {
        const stavesInMeasure = measureList[mIdx];
        if (!stavesInMeasure) continue;

        for (let staffIdx = 0; staffIdx < stavesInMeasure.length; staffIdx += 1) {
          const measure = stavesInMeasure[staffIdx];
          if (!measure) continue;

          const measureSvg = (measure as unknown as { getSVGGElement?: () => SVGGElement }).getSVGGElement?.();
          const vfStaveEl = measureSvg?.querySelector('.vf-stave');
          const staveRect = (vfStaveEl ?? measureSvg)?.getBoundingClientRect();
          const staveTopLocal = staveRect ? staveRect.top - sheetRect.top : 160;
          const safeMascotCeilingY = staveTopLocal - 14;

          // Transparent invisible hit rect across the 5 lines & 4 spaces
          if (vfStaveEl && staveRect && !vfStaveEl.querySelector('.mr-staff-hit')) {
            const svgNS = 'http://www.w3.org/2000/svg';
            const bbox = (vfStaveEl as SVGGraphicsElement).getBBox?.();
            if (bbox && bbox.width > 0) {
              const hitRect = document.createElementNS(svgNS, 'rect');
              hitRect.setAttribute('class', 'mr-staff-hit');
              hitRect.setAttribute('x', String(bbox.x));
              hitRect.setAttribute('y', String(bbox.y - 6));
              hitRect.setAttribute('width', String(bbox.width));
              hitRect.setAttribute('height', String(Math.max(44, bbox.height + 12)));
              hitRect.setAttribute('fill', 'transparent');
              hitRect.style.cursor = 'pointer';
              hitRect.addEventListener('click', (ev) => {
                ev.stopPropagation();
                const clickX = ev.clientX - sheetRect.left;
                const clickY = ev.clientY - sheetRect.top;
                setTeachingCard(
                  buildStaticTeachingCard('staffLines', clickX, clickY, `staff-${mIdx}-${staffIdx}`),
                );
              });
              vfStaveEl.insertBefore(hitRect, vfStaveEl.firstChild);
            }
          }

          for (const se of measure.staffEntries) {
            const relBeat = Math.round(se.relInMeasureTimestamp.RealValue * song.beatsPerMeasure * 100) / 100;
            const absBeat = mIdx * song.beatsPerMeasure + relBeat;

            for (const gve of se.graphicalVoiceEntries) {
              for (const gn of gve.notes) {
                const vfNote = gn as unknown as VexFlowGraphicalNote;
                const svgEl = typeof vfNote.getSVGGElement === 'function' ? vfNote.getSVGGElement() : null;
                if (!svgEl) continue;

                if (gn.sourceNote?.isRest()) {
                  if (staffIdx === 0) {
                    const restPos = toLocal(svgEl.getBoundingClientRect());
                    if (Math.abs(absBeat - Math.round(absBeat)) < 0.08) {
                      beatPointMap.set(Math.round(absBeat), {
                        x: restPos.x,
                        y: safeMascotCeilingY,
                      });
                    }
                    svgEl.style.cursor = 'pointer';
                    svgEl.onclick = (ev) => {
                      ev.stopPropagation();
                      const p = toLocal(svgEl.getBoundingClientRect());
                      setTeachingCard(buildStaticTeachingCard('rest', p.x, p.y, `rest-${mIdx}-${absBeat}`));
                    };
                  } else {
                    svgEl.style.opacity = '0.34';
                  }
                  continue;
                }

                const midi = getOsmdNoteMidi(
                  gn as unknown as {
                    sourceNote?: { Pitch?: { Octave: number; FundamentalNote: number; AccidentalHalfTones: number } };
                  },
                );
                const matchKey =
                  staffIdx === 0 && midi !== null
                    ? `${mIdx}:${Math.round(relBeat * 100)}:${midi}`
                    : '';
                const matchedTarget = matchKey ? targetLookup.get(matchKey) : undefined;

                if (matchedTarget && !nextBindings.has(matchedTarget.id)) {
                  const noteheads =
                    typeof vfNote.getNoteheadSVGs === 'function' ? vfNote.getNoteheadSVGs() : [];
                  const noteRect = (noteheads[0] ?? svgEl).getBoundingClientRect();
                  const fullNoteRect = svgEl.getBoundingClientRect();
                  const pos = toLocal(noteRect);
                  const noteTopLocal = fullNoteRect.top - sheetRect.top;
                  const safeNoteMascotY = Math.min(safeMascotCeilingY, noteTopLocal - 10);

                  nextBindings.set(matchedTarget.id, {
                    noteId: matchedTarget.id,
                    gNote: vfNote,
                    noteheadPos: pos,
                    staffTopY: safeNoteMascotY,
                  });

                  if (Math.abs(absBeat - Math.round(absBeat)) < 0.08) {
                    beatPointMap.set(Math.round(absBeat), { x: pos.x, y: safeNoteMascotY });
                  }

                  svgEl.style.cursor = 'pointer';
                  svgEl.setAttribute('data-note-id', matchedTarget.id);
                  svgEl.onclick = (ev) => {
                    ev.stopPropagation();
                    const p = toLocal((noteheads[0] ?? svgEl).getBoundingClientRect());
                    setTeachingCard(
                      buildNoteTeachingCard({
                        id: matchedTarget.id,
                        midi: matchedTarget.midi,
                        durationBeats: matchedTarget.durationBeats,
                        baseOctave,
                        anchorX: p.x,
                        anchorY: p.y,
                      }),
                    );
                  };
                } else {
                  if (typeof vfNote.setColor === 'function') {
                    vfNote.setColor('#78716c', NOTE_COLOR_OPTIONS);
                  }
                  svgEl.style.opacity = '0.36';
                  if (midi !== null) {
                    svgEl.style.cursor = 'pointer';
                    svgEl.onclick = (ev) => {
                      ev.stopPropagation();
                      const p = toLocal(svgEl.getBoundingClientRect());
                      setTeachingCard(
                        buildNoteTeachingCard({
                          id: `acc-${mIdx}-${relBeat}-${midi}`,
                          midi,
                          durationBeats: 1,
                          baseOctave,
                          anchorX: p.x,
                          anchorY: p.y,
                        }),
                      );
                    };
                  }
                }
              }
            }
          }
        }
      }

      if (svgRoot) {
        const bindDirectClick = (
          el: Element | undefined,
          kind: 'trebleClef' | 'bassClef' | 'timeSignature' | 'keySignature' | 'titleComposer' | 'tempoMark',
          id: string,
        ) => {
          if (!el) return;
          (el as SVGElement).style.cursor = 'pointer';
          el.addEventListener('click', (ev) => {
            ev.stopPropagation();
            const p = toLocal(el.getBoundingClientRect());
            setTeachingCard(buildStaticTeachingCard(kind, p.x, p.y, id));
          });
        };

        const clefs = svgRoot.querySelectorAll('.vf-clef');
        bindDirectClick(clefs[0], 'trebleClef', 'svg-treble-clef');
        bindDirectClick(clefs[1], 'bassClef', 'svg-bass-clef');

        const timeSigs = svgRoot.querySelectorAll('.vf-timesig');
        bindDirectClick(timeSigs[0], 'timeSignature', 'svg-time-sig');

        const keySigs = svgRoot.querySelectorAll('.vf-keysignature');
        bindDirectClick(keySigs[0], 'keySignature', 'svg-key-sig');

        const textNodes = Array.from(svgRoot.querySelectorAll('text'));
        const titleNode = textNodes.find((t) => t.textContent?.includes(song.title.slice(0, 4)));
        bindDirectClick(titleNode, 'titleComposer', 'svg-title');
        const tempoNode = textNodes.find((t) => t.textContent?.includes(`= ${song.bpm}`));
        bindDirectClick(tempoNode, 'tempoMark', 'svg-tempo');
      }

      const resolvedBeats: Point2D[] = [];
      for (let b = 0; b <= song.totalBeats; b += 1) {
        const exact = beatPointMap.get(b);
        if (exact) {
          resolvedBeats.push(exact);
          continue;
        }
        let prevBeat = b - 1;
        while (prevBeat >= 0 && !beatPointMap.has(prevBeat)) prevBeat -= 1;
        let nextBeat = b + 1;
        while (nextBeat <= song.totalBeats && !beatPointMap.has(nextBeat)) nextBeat += 1;

        const prevPt = prevBeat >= 0 ? beatPointMap.get(prevBeat)! : { x: 160, y: 150 };
        if (nextBeat <= song.totalBeats && prevBeat >= 0) {
          const nextPt = beatPointMap.get(nextBeat)!;
          if (Math.abs(nextPt.y - prevPt.y) < 40) {
            const ratio = (b - prevBeat) / (nextBeat - prevBeat);
            resolvedBeats.push({ x: prevPt.x + (nextPt.x - prevPt.x) * ratio, y: prevPt.y });
          } else {
            resolvedBeats.push({ x: prevPt.x + 32, y: prevPt.y });
          }
        } else {
          resolvedBeats.push({ x: prevPt.x + 32, y: prevPt.y });
        }
      }

      setBindings(nextBindings);
      setBeatCoords(resolvedBeats);
      setRenderVersion((v) => v + 1);
    };

    const run = async () => {
      try {
        await osmd.load(song.musicXml);
        if (cancelled) return;
        osmd.render();
        extractLayout();
      } catch (err) {
        console.error('OSMD render error:', err);
      }
    };

    void run();

    let resizeTimer: number | undefined;
    const observer = new ResizeObserver(() => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        if (!cancelled && osmdInstanceRef.current) {
          try {
            osmdInstanceRef.current.render();
            extractLayout();
          } catch {
            // Ignore resize during unmount
          }
        }
      }, 200);
    });
    observer.observe(sheet);

    return () => {
      cancelled = true;
      window.clearTimeout(resizeTimer);
      observer.disconnect();
    };
  }, [song, baseOctave]);

  useEffect(() => {
    const completedSet = new Set(completedNoteIds);
    const activeTarget = song.targetNotes[currentNoteIndex];

    bindings.forEach((binding, noteId) => {
      if (typeof binding.gNote.setColor !== 'function') return;
      if (completedSet.has(noteId)) {
        binding.gNote.setColor('#1f6f66', NOTE_COLOR_OPTIONS);
      } else if (activeTarget && activeTarget.id === noteId) {
        binding.gNote.setColor('#9a5b13', NOTE_COLOR_OPTIONS);
      } else {
        binding.gNote.setColor('#1c1917', NOTE_COLOR_OPTIONS);
      }
    });
  }, [bindings, completedNoteIds, currentNoteIndex, song.targetNotes, renderVersion]);

  const activeTarget = song.targetNotes[currentNoteIndex];
  const activeBinding = activeTarget ? bindings.get(activeTarget.id) : undefined;

  useEffect(() => {
    if (!activeBinding || !sheetRef.current || phase === 'ready') return;
    const sheetTop = sheetRef.current.getBoundingClientRect().top;
    const noteViewportY = sheetTop + activeBinding.noteheadPos.y;
    if (noteViewportY > window.innerHeight - 150 || noteViewportY < 90) {
      window.scrollBy({
        top: noteViewportY - window.innerHeight * 0.42,
        behavior: 'smooth',
      });
    }
  }, [activeBinding, phase]);

  const mascotPos = useMemo(() => {
    if (phase === 'listening' && beatCoords.length > 0) {
      const clampedBeat = Math.max(0, Math.min(beatCoords.length - 1, currentBeat));
      const idx0 = Math.floor(clampedBeat);
      const idx1 = Math.min(beatCoords.length - 1, idx0 + 1);
      const frac = clampedBeat - idx0;
      const p0 = beatCoords[idx0];
      const p1 = beatCoords[idx1];
      if (Math.abs(p1.y - p0.y) > 45) {
        return frac < 0.85 ? p0 : p1;
      }
      return { x: p0.x + (p1.x - p0.x) * frac, y: p0.y + (p1.y - p0.y) * frac };
    }
    if (activeBinding) {
      return { x: activeBinding.noteheadPos.x, y: activeBinding.staffTopY };
    }
    return beatCoords[0] ?? { x: 160, y: 150 };
  }, [phase, beatCoords, currentBeat, activeBinding]);

  return (
    <main
      ref={sheetRef}
      className={`parchment-sheet ${isDragOver ? 'drag-over' : ''}`}
      onClick={() => setTeachingCard(null)}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        const file = e.dataTransfer.files?.[0];
        if (file) onDropScoreFile(file);
      }}
      data-testid="a4-sheet"
    >
      {/* Classical manuscript ornamental border corners */}
      <div className="manuscript-inner-frame" aria-hidden="true" />

      {isDragOver && (
        <div className="drag-hint-overlay">松开以展开您的乐谱手稿</div>
      )}

      <div ref={osmdHostRef} className="osmd-canvas" data-testid="osmd-canvas" />

      {/* Subtle sepia-gold halo around the active notehead (no text badges) */}
      {activeBinding && phase !== 'completed' && phase !== 'listening' && (
        <div
          className="active-note-halo"
          style={{
            left: `${activeBinding.noteheadPos.x}px`,
            top: `${activeBinding.noteheadPos.y}px`,
          }}
          data-testid="active-note-halo"
        />
      )}

      {/* Gemini 4-pointed star visual metronome */}
      <MascotGuide
        x={mascotPos.x}
        y={mascotPos.y}
        beatProgress={phase === 'listening' ? currentBeat : mascotBobPhase}
        isError={isError}
      />

      {/* Classical marginalia popover */}
      <TeachingPopover
        card={teachingCard}
        containerWidth={sheetWidth}
        onClose={() => setTeachingCard(null)}
        onPlaySampleNote={onPlaySampleNote}
      />

      <footer className="paper-meta-footer">
        <span>{song.title}</span>
        <span>轻触谱上音符、谱号或五线，可阅页边批注</span>
      </footer>
    </main>
  );
};
