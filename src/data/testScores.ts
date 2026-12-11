import { parseMusicXmlScore } from '../engine/musicXmlParser';
import type { ScoreSongDefinition } from '../types/music';

interface RawMeasure {
  treble: Array<{ midi: number | null; durationBeats: number }>;
  bass: Array<{ midi: number | null; durationBeats: number }>;
}

const STEP_MAP: Array<{ step: string; alter?: number }> = [
  { step: 'C' },
  { step: 'C', alter: 1 },
  { step: 'D' },
  { step: 'D', alter: 1 },
  { step: 'E' },
  { step: 'F' },
  { step: 'F', alter: 1 },
  { step: 'G' },
  { step: 'G', alter: 1 },
  { step: 'A' },
  { step: 'A', alter: 1 },
  { step: 'B' },
];

function durationToType(durationBeats: number): string {
  if (durationBeats >= 4) return 'whole';
  if (durationBeats >= 2) return 'half';
  if (durationBeats >= 1) return 'quarter';
  return 'eighth';
}

function noteXml(
  note: { midi: number | null; durationBeats: number },
  staff: 1 | 2,
  voice: 1 | 2,
  divisions: number,
): string {
  const dur = Math.round(note.durationBeats * divisions);
  const type = durationToType(note.durationBeats);
  if (note.midi === null) {
    return `      <note>
        <rest/>
        <duration>${dur}</duration>
        <voice>${voice}</voice>
        <type>${type}</type>
        <staff>${staff}</staff>
      </note>`;
  }
  const pc = ((note.midi % 12) + 12) % 12;
  const octave = Math.floor(note.midi / 12) - 1;
  const { step, alter } = STEP_MAP[pc];
  return `      <note>
        <pitch>
          <step>${step}</step>${alter !== undefined ? `\n          <alter>${alter}</alter>` : ''}
          <octave>${octave}</octave>
        </pitch>
        <duration>${dur}</duration>
        <voice>${voice}</voice>
        <type>${type}</type>${alter !== undefined ? '\n        <accidental>sharp</accidental>' : ''}
        <staff>${staff}</staff>
      </note>`;
}

function buildGrandStaffXml(
  title: string,
  subtitle: string,
  composer: string,
  bpm: number,
  measures: RawMeasure[],
): string {
  const divisions = 2;
  const measuresXml = measures
    .map((m, idx) => {
      const attrs =
        idx === 0
          ? `      <attributes>
        <divisions>${divisions}</divisions>
        <key><fifths>0</fifths></key>
        <time><beats>4</beats><beat-type>4</beat-type></time>
        <staves>2</staves>
        <clef number="1"><sign>G</sign><line>2</line></clef>
        <clef number="2"><sign>F</sign><line>4</line></clef>
      </attributes>
      <direction placement="above">
        <direction-type>
          <metronome parentheses="no">
            <beat-unit>quarter</beat-unit>
            <per-minute>${bpm}</per-minute>
          </metronome>
        </direction-type>
        <sound tempo="${bpm}"/>
      </direction>\n`
          : '';

      const treble = m.treble.map((n) => noteXml(n, 1, 1, divisions)).join('\n');
      const bass = m.bass.map((n) => noteXml(n, 2, 2, divisions)).join('\n');

      return `    <measure number="${idx + 1}">
${attrs}${treble}
      <backup><duration>8</duration></backup>
${bass}
    </measure>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="3.1">
  <work>
    <work-title>${title}</work-title>
  </work>
  <movement-title>${subtitle}</movement-title>
  <identification>
    <creator type="composer">${composer}</creator>
  </identification>
  <part-list>
    <score-part id="P1">
      <part-name>Piano</part-name>
    </score-part>
  </part-list>
  <part id="P1">
${measuresXml}
  </part>
</score-partwise>`;
}

/**
 * Built-in 16-measure full-page A4 lyrical piano score (100% original CC0).
 * Designed with flowing left-hand arpeggio accompaniment, soaring melody (A minor / C major),
 * one expressive F#4 black key, and a high-register phrase (D5/E5) to demonstrate automatic octave adaptation.
 */
const SILENT_HORIZON_XML = buildGrandStaffXml(
  'Prelude in A Minor · 寂静星辰序曲',
  'Andante cantabile · Opus I',
  'Archival Manuscript',
  70,
  [
    // Phrase 1 (M1-M4): Gentle Am -> F -> C -> G progression
    {
      treble: [{ midi: 64, durationBeats: 1 }, { midi: 69, durationBeats: 1 }, { midi: 71, durationBeats: 1 }, { midi: 72, durationBeats: 1 }],
      bass: [{ midi: 45, durationBeats: 1 }, { midi: 52, durationBeats: 1 }, { midi: 57, durationBeats: 1 }, { midi: 52, durationBeats: 1 }],
    },
    {
      treble: [{ midi: 69, durationBeats: 2 }, { midi: 64, durationBeats: 1 }, { midi: 65, durationBeats: 1 }],
      bass: [{ midi: 41, durationBeats: 1 }, { midi: 48, durationBeats: 1 }, { midi: 53, durationBeats: 1 }, { midi: 48, durationBeats: 1 }],
    },
    {
      treble: [{ midi: 67, durationBeats: 1 }, { midi: 64, durationBeats: 1 }, { midi: 62, durationBeats: 2 }],
      bass: [{ midi: 48, durationBeats: 1 }, { midi: 55, durationBeats: 1 }, { midi: 43, durationBeats: 1 }, { midi: 50, durationBeats: 1 }],
    },
    {
      treble: [{ midi: 64, durationBeats: 2 }, { midi: null, durationBeats: 2 }],
      bass: [{ midi: 45, durationBeats: 1 }, { midi: 52, durationBeats: 1 }, { midi: 57, durationBeats: 2 }],
    },
    // Phrase 2 (M5-M8): Flowing eighth notes + gentle rest
    {
      treble: [{ midi: 64, durationBeats: 1 }, { midi: 69, durationBeats: 0.5 }, { midi: 71, durationBeats: 0.5 }, { midi: 72, durationBeats: 1 }, { midi: 71, durationBeats: 1 }],
      bass: [{ midi: 45, durationBeats: 1 }, { midi: 52, durationBeats: 1 }, { midi: 57, durationBeats: 1 }, { midi: 52, durationBeats: 1 }],
    },
    {
      treble: [{ midi: 69, durationBeats: 1 }, { midi: 65, durationBeats: 1 }, { midi: 67, durationBeats: 2 }],
      bass: [{ midi: 41, durationBeats: 1 }, { midi: 48, durationBeats: 1 }, { midi: 43, durationBeats: 1 }, { midi: 55, durationBeats: 1 }],
    },
    {
      treble: [{ midi: 64, durationBeats: 1 }, { midi: 67, durationBeats: 1 }, { midi: 69, durationBeats: 1 }, { midi: 67, durationBeats: 1 }],
      bass: [{ midi: 48, durationBeats: 1 }, { midi: 55, durationBeats: 1 }, { midi: 52, durationBeats: 1 }, { midi: 55, durationBeats: 1 }],
    },
    {
      treble: [{ midi: 64, durationBeats: 2 }, { midi: null, durationBeats: 1 }, { midi: 62, durationBeats: 1 }],
      bass: [{ midi: 40, durationBeats: 1 }, { midi: 47, durationBeats: 1 }, { midi: 52, durationBeats: 2 }],
    },
    // Phrase 3 (M9-M12): Emotional lift into D5/E5 (auto octave shift!) & expressive F#4
    {
      treble: [{ midi: 64, durationBeats: 1 }, { midi: 66, durationBeats: 1 }, { midi: 67, durationBeats: 1 }, { midi: 71, durationBeats: 1 }],
      bass: [{ midi: 50, durationBeats: 1 }, { midi: 57, durationBeats: 1 }, { midi: 43, durationBeats: 1 }, { midi: 50, durationBeats: 1 }],
    },
    {
      treble: [{ midi: 69, durationBeats: 2 }, { midi: 72, durationBeats: 1 }, { midi: 74, durationBeats: 1 }],
      bass: [{ midi: 45, durationBeats: 1 }, { midi: 52, durationBeats: 1 }, { midi: 57, durationBeats: 1 }, { midi: 52, durationBeats: 1 }],
    },
    {
      treble: [{ midi: 76, durationBeats: 2 }, { midi: 74, durationBeats: 1 }, { midi: 72, durationBeats: 1 }],
      bass: [{ midi: 41, durationBeats: 1 }, { midi: 48, durationBeats: 1 }, { midi: 53, durationBeats: 1 }, { midi: 48, durationBeats: 1 }],
    },
    {
      treble: [{ midi: 71, durationBeats: 2 }, { midi: 67, durationBeats: 1 }, { midi: 64, durationBeats: 1 }],
      bass: [{ midi: 43, durationBeats: 1 }, { midi: 50, durationBeats: 1 }, { midi: 55, durationBeats: 2 }],
    },
    // Phrase 4 (M13-M16): Resolution back to serene ending
    {
      treble: [{ midi: 65, durationBeats: 1 }, { midi: 64, durationBeats: 1 }, { midi: 62, durationBeats: 1 }, { midi: 60, durationBeats: 1 }],
      bass: [{ midi: 41, durationBeats: 1 }, { midi: 48, durationBeats: 1 }, { midi: 50, durationBeats: 1 }, { midi: 43, durationBeats: 1 }],
    },
    {
      treble: [{ midi: 62, durationBeats: 2 }, { midi: 64, durationBeats: 1 }, { midi: 67, durationBeats: 1 }],
      bass: [{ midi: 43, durationBeats: 1 }, { midi: 50, durationBeats: 1 }, { midi: 55, durationBeats: 1 }, { midi: 50, durationBeats: 1 }],
    },
    {
      treble: [{ midi: 69, durationBeats: 1 }, { midi: 67, durationBeats: 1 }, { midi: 64, durationBeats: 1 }, { midi: 62, durationBeats: 1 }],
      bass: [{ midi: 45, durationBeats: 1 }, { midi: 52, durationBeats: 1 }, { midi: 43, durationBeats: 1 }, { midi: 50, durationBeats: 1 }],
    },
    {
      treble: [{ midi: 60, durationBeats: 4 }],
      bass: [{ midi: 36, durationBeats: 1 }, { midi: 48, durationBeats: 1 }, { midi: 55, durationBeats: 2 }],
    },
  ],
);

export function getDefaultBuiltinScore(): ScoreSongDefinition {
  return parseMusicXmlScore(SILENT_HORIZON_XML, {
    id: 'silent-horizon-full',
    subtitleOverride: 'Andante cantabile · 古典手稿练习曲',
    copyrightNotice: 'CC0 古典手稿',
  });
}
