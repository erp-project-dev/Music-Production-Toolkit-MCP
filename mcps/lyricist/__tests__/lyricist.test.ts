import { describe, expect, it } from 'vitest';

import { lyricist } from '../index.ts';
import { phrases, plainLine, syllables } from '../utils/lyrics.util.ts';

const tool = (name: string) => {
  const t = lyricist()
    .tools()
    .find((x) => x.name === name);
  if (!t) throw new Error(`missing ${name}`);
  return t;
};
const note = (beat: number, length = 1) => ({ pitch: 60, beat, length, velocity: 90 });

describe('lyricist', () => {
  it('asks the language first', async () => {
    expect(JSON.stringify(await tool('lyrics_map').run({}))).toMatch(/language/);
  });

  it('returns the block to copy and warns when the chorus changes', async () => {
    const r = await tool('lyrics_format').run({
      sections: [
        { label: 'Verse I', lines: ['som-bras del a-yer', 'line two'] },
        { label: 'Chorus', lines: ['hook'] },
        { label: 'Chorus', lines: ['hook changed'] },
      ],
    });
    expect(r).toEqual({
      block: '[Verse I]\nsombras del ayer\nline two\n\n[Chorus]\nhook\n\n[Chorus]\nhook changed',
      warnings: ['Chorus is not the same every time it repeats.'],
    });
  });

  it('counts the syllables as split, with "_" for a held syllable', () => {
    expect(syllables('som-bras del a-yer _')).toEqual(['som', 'bras', 'del', 'a', 'yer', '_']);
    expect(plainLine('a-yer _ no')).toBe('ayer no');
  });

  it('splits a melody into phrases at silences and refuses chords', () => {
    expect(phrases([note(0), note(1), note(3)]).map((p) => p.length)).toEqual([2, 1]);
    expect(() => phrases([note(0), note(0.5)])).toThrow(/two notes at once/);
  });

  it('fits each line to the next phrase, in any language', async () => {
    const r = await tool('lyrics_fit').run({
      sections: [{ label: 'Verse I', lines: ['shad-ows', 'of yes-ter-day'] }],
      melody: { notes: [note(0), note(1), note(3), note(4), note(5)] },
    });
    expect(r).toMatchObject({
      fits: false,
      phrases: 2,
      lines: [
        { line: 'shad-ows', syllables: 2, notes: 2, fits: true, sung: [{ syllable: 'shad', note: 'C3' }, { syllable: 'ows' }] },
        { line: 'of yes-ter-day', syllables: 4, notes: 3, fits: false, problem: '1 syllable(s) too many' },
      ],
    });
  });
});
