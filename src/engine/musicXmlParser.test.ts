import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { extractMusicXmlFromBuffer, parseMusicXmlScore } from './musicXmlParser';

const SAMPLE_COMPLEX_XML = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="3.1">
  <work><work-title>Call of Silence (Test Mock)</work-title></work>
  <identification><creator type="composer">Test Arranger</creator></identification>
  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes>
        <divisions>2</divisions>
        <key><fifths>-1</fifths></key>
        <time><beats>4</beats><beat-type>4</beat-type></time>
        <staves>2</staves>
      </attributes>
      <direction><sound tempo="76"/></direction>
      <note>
        <pitch><step>A</step><octave>4</octave></pitch>
        <duration>2</duration><voice>1</voice><type>quarter</type><staff>1</staff>
      </note>
      <note>
        <chord/>
        <pitch><step>F</step><octave>4</octave></pitch>
        <duration>2</duration><voice>1</voice><type>quarter</type><staff>1</staff>
      </note>
      <note>
        <pitch><step>B</step><alter>-1</alter><octave>4</octave></pitch>
        <duration>2</duration><voice>1</voice><type>quarter</type><staff>1</staff>
        <tie type="start"/>
      </note>
      <note>
        <pitch><step>B</step><alter>-1</alter><octave>4</octave></pitch>
        <duration>4</duration><voice>1</voice><type>half</type><staff>1</staff>
        <tie type="stop"/>
      </note>
      <backup><duration>8</duration></backup>
      <note>
        <pitch><step>D</step><octave>3</octave></pitch>
        <duration>4</duration><voice>2</voice><type>half</type><staff>2</staff>
      </note>
      <note>
        <pitch><step>G</step><octave>3</octave></pitch>
        <duration>4</duration><voice>2</voice><type>half</type><staff>2</staff>
      </note>
    </measure>
  </part>
</score-partwise>`;

describe('musicXmlParser', () => {
  it('picks top melody note from chords, skips tied continuations, and attaches bass accompaniment', () => {
    const parsed = parseMusicXmlScore(SAMPLE_COMPLEX_XML, { isUserImported: true });
    expect(parsed.title).toBe('Call of Silence (Test Mock)');
    expect(parsed.bpm).toBe(76);
    // Beat 0: A4(69) melody + F4(65) chord + D3(50) bass; Beat 1: Bb4(70) (tie stop at beat 2 skipped!)
    expect(parsed.targetNotes.map((n) => n.midi)).toEqual([69, 70]);
    expect(parsed.targetNotes[0].accompanimentMidis).toEqual(expect.arrayContaining([65, 50]));
    expect(parsed.targetNotes[1].isBlackKey).toBe(true); // Bb4 = 70 is a black key
  });

  it('extracts MusicXML cleanly from compressed .mxl archive', async () => {
    const zip = new JSZip();
    zip.file(
      'META-INF/container.xml',
      '<?xml version="1.0"?><container><rootfiles><rootfile full-path="score.musicxml"/></rootfiles></container>',
    );
    zip.file('score.musicxml', SAMPLE_COMPLEX_XML);
    const buf = await zip.generateAsync({ type: 'arraybuffer' });

    const xml = await extractMusicXmlFromBuffer(buf, 'call_of_silence.mxl');
    expect(xml).toContain('Call of Silence (Test Mock)');
  });
});
