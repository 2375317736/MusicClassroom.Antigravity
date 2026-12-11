import JSZip from 'jszip';
import {
  DEFAULT_BASE_OCTAVE,
  isBlackMidi,
  midiToPitchName,
  midiToSolfege,
} from './keyboardMap';
import type {
  BeatAnchor,
  ScoreSongDefinition,
  ScoreSoundEvent,
  TargetNoteEvent,
} from '../types/music';

const STEP_SEMITONE: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

interface ParsedRawNote {
  measureIndex: number;
  measureNumber: number;
  beatInMeasureStart: number;
  beatStart: number;
  durationBeats: number;
  midi: number | null;
  staff: 1 | 2;
  voice: number;
  isRest: boolean;
  isTieContinuation: boolean;
}

/**
 * Extract plain MusicXML text from either an uncompressed .xml/.musicxml file
 * or a compressed .mxl archive.
 */
export async function extractMusicXmlFromBuffer(
  buffer: ArrayBuffer,
  fileName: string,
): Promise<string> {
  const lower = fileName.toLowerCase();
  if (!lower.endsWith('.mxl')) {
    return new TextDecoder('utf-8').decode(buffer);
  }

  const zip = await JSZip.loadAsync(buffer);
  const containerFile = zip.file('META-INF/container.xml');
  if (containerFile) {
    const containerXml = await containerFile.async('text');
    const match = containerXml.match(/full-path=["']([^"']+)["']/i);
    if (match?.[1]) {
      const rootEntry = zip.file(match[1]);
      if (rootEntry) {
        return rootEntry.async('text');
      }
    }
  }

  // Fallback: pick first non-META-INF xml/musicxml entry
  const candidateName = Object.keys(zip.files).find(
    (name) =>
      !name.startsWith('META-INF') &&
      !zip.files[name].dir &&
      (name.toLowerCase().endsWith('.musicxml') || name.toLowerCase().endsWith('.xml')),
  );
  if (!candidateName) {
    throw new Error('压缩包中未找到有效的 MusicXML 乐谱文件');
  }
  return zip.file(candidateName)!.async('text');
}

function getChildText(parent: Element, selector: string): string | undefined {
  const el = parent.querySelector(selector);
  const txt = el?.textContent?.trim();
  return txt || undefined;
}

export function parseMusicXmlScore(
  musicXml: string,
  options?: {
    id?: string;
    titleOverride?: string;
    subtitleOverride?: string;
    copyrightNotice?: string;
    isUserImported?: boolean;
    inlineHintsByNoteIndex?: Record<number, string>;
  },
): ScoreSongDefinition {
  const parser = new DOMParser();
  const doc = parser.parseFromString(musicXml, 'application/xml');
  const parseError = doc.querySelector('parsererror');
  if (parseError) {
    throw new Error('MusicXML 格式解析失败，请确认文件完整有效');
  }

  const title =
    options?.titleOverride ??
    getChildText(doc.documentElement, 'work > work-title') ??
    getChildText(doc.documentElement, 'movement-title') ??
    '未命名钢琴全谱';

  const composer =
    getChildText(doc.documentElement, 'identification > creator[type="composer"]') ??
    getChildText(doc.documentElement, 'identification > creator') ??
    '钢琴独奏全谱';

  const part = doc.querySelector('part');
  if (!part) {
    throw new Error('MusicXML 中未找到乐器声部 (<part>)');
  }

  const measures = Array.from(part.children).filter((el) => el.tagName === 'measure');
  if (measures.length === 0) {
    throw new Error('MusicXML 中未包含小节 (<measure>)');
  }

  let divisions = 1;
  let beatsPerMeasure = 4;
  let beatUnit = 4;
  let bpm = 72;
  let globalBeatOffset = 0;

  const rawNotes: ParsedRawNote[] = [];

  for (let mIdx = 0; mIdx < measures.length; mIdx += 1) {
    const measureEl = measures[mIdx];
    const measureNumber = Number(measureEl.getAttribute('number')) || mIdx + 1;

    const attrEl = measureEl.querySelector(':scope > attributes');
    if (attrEl) {
      const divText = getChildText(attrEl, 'divisions');
      if (divText && Number(divText) > 0) divisions = Number(divText);
      const beatsText = getChildText(attrEl, 'time > beats');
      const beatTypeText = getChildText(attrEl, 'time > beat-type');
      if (beatsText && Number(beatsText) > 0) beatsPerMeasure = Number(beatsText);
      if (beatTypeText && Number(beatTypeText) > 0) beatUnit = Number(beatTypeText);
    }

    // Check tempo directives in measure
    const soundEl = measureEl.querySelector('sound[tempo]');
    if (soundEl) {
      const t = Number(soundEl.getAttribute('tempo'));
      if (t > 20 && t < 300) bpm = Math.round(t);
    } else {
      const perMin = getChildText(measureEl, 'direction metronome > per-minute');
      if (perMin && Number(perMin) > 20 && Number(perMin) < 300) {
        bpm = Math.round(Number(perMin));
      }
    }

    const quarterMultiplier = 4 / beatUnit;
    const measureQuarterBeats = beatsPerMeasure * quarterMultiplier;

    let cursorDivisions = 0;
    let lastNoteStartDivisions = 0;

    for (const child of Array.from(measureEl.children)) {
      if (child.tagName === 'backup') {
        const dur = Number(getChildText(child, 'duration') ?? '0');
        cursorDivisions = Math.max(0, cursorDivisions - dur);
        continue;
      }
      if (child.tagName === 'forward') {
        const dur = Number(getChildText(child, 'duration') ?? '0');
        cursorDivisions += dur;
        continue;
      }
      if (child.tagName !== 'note') continue;

      // Skip ornament grace notes
      if (child.querySelector(':scope > grace')) continue;

      const isChord = Boolean(child.querySelector(':scope > chord'));
      const durDivisions = Number(getChildText(child, 'duration') ?? '0');
      const startDiv = isChord ? lastNoteStartDivisions : cursorDivisions;
      if (!isChord) {
        lastNoteStartDivisions = cursorDivisions;
        cursorDivisions += durDivisions;
      }

      const beatInMeasureStart = Math.round((startDiv / divisions) * 1000) / 1000;
      const durationBeats = Math.max(0.25, Math.round((durDivisions / divisions) * 1000) / 1000);
      const staff = (Number(getChildText(child, 'staff')) === 2 ? 2 : 1) as 1 | 2;
      const voice = Number(getChildText(child, 'voice')) || staff;
      const isRest = Boolean(child.querySelector(':scope > rest'));

      const tieEls = Array.from(child.querySelectorAll('tie, notations > tied'));
      const hasTieStop = tieEls.some((el) => el.getAttribute('type') === 'stop');

      let midi: number | null = null;
      if (!isRest) {
        const step = getChildText(child, 'pitch > step');
        const octaveStr = getChildText(child, 'pitch > octave');
        const alterStr = getChildText(child, 'pitch > alter');
        if (step && octaveStr !== undefined && STEP_SEMITONE[step] !== undefined) {
          const octave = Number(octaveStr);
          const alter = alterStr ? Number(alterStr) : 0;
          midi = (octave + 1) * 12 + STEP_SEMITONE[step] + alter;
        }
      }

      rawNotes.push({
        measureIndex: mIdx,
        measureNumber,
        beatInMeasureStart,
        beatStart: Math.round((globalBeatOffset + beatInMeasureStart) * 1000) / 1000,
        durationBeats,
        midi,
        staff,
        voice,
        isRest,
        isTieContinuation: hasTieStop,
      });
    }

    globalBeatOffset += measureQuarterBeats;
  }

  // Group Staff 1 playable melody onsets by beatStart (pick highest note if chord)
  const melodyBuckets = new Map<number, ParsedRawNote[]>();
  const accompanimentOnsets: ParsedRawNote[] = [];
  const soundEvents: ScoreSoundEvent[] = [];

  for (const rn of rawNotes) {
    if (!rn.isRest && rn.midi !== null && !rn.isTieContinuation) {
      soundEvents.push({
        beatStart: rn.beatStart,
        durationBeats: rn.durationBeats,
        midi: rn.midi,
        staff: rn.staff,
      });
    }

    if (rn.staff === 1 && !rn.isRest && rn.midi !== null && !rn.isTieContinuation) {
      const bucketKey = Math.round(rn.beatStart * 100) / 100;
      const arr = melodyBuckets.get(bucketKey) ?? [];
      arr.push(rn);
      melodyBuckets.set(bucketKey, arr);
    } else if (!rn.isRest && rn.midi !== null && !rn.isTieContinuation) {
      accompanimentOnsets.push(rn);
    }
  }

  // Fallback: if score only had bass staff notes, promote all non-rest notes
  if (melodyBuckets.size === 0) {
    for (const rn of rawNotes) {
      if (!rn.isRest && rn.midi !== null && !rn.isTieContinuation) {
        const bucketKey = Math.round(rn.beatStart * 100) / 100;
        const arr = melodyBuckets.get(bucketKey) ?? [];
        arr.push(rn);
        melodyBuckets.set(bucketKey, arr);
      }
    }
  }

  const sortedBeatKeys = Array.from(melodyBuckets.keys()).sort((a, b) => a - b);
  const songId = options?.id ?? `score-${Date.now()}`;
  const targetNotes: TargetNoteEvent[] = [];

  sortedBeatKeys.forEach((beatKey, idx) => {
    const group = melodyBuckets.get(beatKey)!;
    // Choose highest pitch note as the beginner melody note; lower voices become accompaniment
    group.sort((a, b) => (b.midi ?? 0) - (a.midi ?? 0));
    const lead = group[0];
    const leadMidi = lead.midi!;

    const sameBeatLower = group
      .slice(1)
      .map((n) => n.midi!)
      .filter((m) => m !== leadMidi);

    const bassCompanion = accompanimentOnsets
      .filter((n) => Math.abs(n.beatStart - lead.beatStart) < 0.16)
      .map((n) => n.midi!);

    const accompanimentMidis = Array.from(new Set([...sameBeatLower, ...bassCompanion]));

    targetNotes.push({
      id: `${songId}-m${lead.measureNumber}-n${idx}`,
      measureIndex: lead.measureIndex,
      measureNumber: lead.measureNumber,
      beatInMeasureStart: lead.beatInMeasureStart,
      beatStart: lead.beatStart,
      durationBeats: lead.durationBeats,
      midi: leadMidi,
      pitchName: midiToPitchName(leadMidi),
      solfege: midiToSolfege(leadMidi),
      staff: lead.staff,
      isBlackKey: isBlackMidi(leadMidi),
      accompanimentMidis,
      inlineHint: options?.inlineHintsByNoteIndex?.[idx],
    });
  });

  const restBeats = new Set<number>();
  for (const rn of rawNotes) {
    if (rn.staff === 1 && rn.isRest) {
      for (let b = 0; b < rn.durationBeats; b += 1) {
        restBeats.add(Math.floor(rn.beatStart + b));
      }
    }
  }

  const totalBeats = Math.max(1, Math.ceil(globalBeatOffset));
  const beatAnchors: BeatAnchor[] = [];
  for (let b = 0; b < totalBeats; b += 1) {
    const measureNumber = Math.floor(b / beatsPerMeasure) + 1;
    const beatInMeasure = (b % beatsPerMeasure) + 1;
    const isRest = restBeats.has(b);
    const startingNote = targetNotes.find((n) => Math.abs(n.beatStart - b) < 0.12);
    const activeNote =
      startingNote ??
      targetNotes.find((n) => b >= n.beatStart && b < n.beatStart + n.durationBeats);

    let bubbleText: string | undefined;
    if (b === 0) {
      bubbleText = '跟着我学！按亮起的按键开始';
    } else if (isRest) {
      bubbleText = '歇一拍～';
    } else if (startingNote?.isBlackKey) {
      bubbleText = '点亮黑键！按上方对应键';
    }

    beatAnchors.push({
      beatIndex: b,
      measureNumber,
      beatInMeasure,
      isRest,
      noteId: activeNote?.id,
      bubbleText,
    });
  }

  const firstMidi = targetNotes[0]?.midi ?? 60;
  const defaultBaseOctave =
    firstMidi >= 72 ? 5 : firstMidi < 48 ? 3 : DEFAULT_BASE_OCTAVE;

  return {
    id: songId,
    title,
    subtitle:
      options?.subtitleOverride ??
      (options?.isUserImported
        ? '本地导入个人乐谱（仅保存在当前浏览器）'
        : '完整纸质钢琴全谱'),
    composer,
    copyrightNotice:
      options?.copyrightNotice ??
      (options?.isUserImported ? '个人本地导入乐谱' : 'CC0 原创开源全谱'),
    bpm,
    beatsPerMeasure,
    beatUnit,
    totalMeasures: measures.length,
    totalBeats,
    defaultBaseOctave,
    musicXml,
    isUserImported: options?.isUserImported,
    targetNotes,
    soundEvents: soundEvents.sort((a, b) => a.beatStart - b.beatStart),
    beatAnchors,
  };
}
