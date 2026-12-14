import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { encodeNotes } from '@mpm/core/midi/midi-file.util.ts';

import { referenceGrooves } from '../utils/grooves.util.ts';

const scratch = () => mkdtempSync(join(tmpdir(), 'mpm-drums-'));

describe('reference grooves', () => {
  let previous: string | undefined;
  let root: string;
  beforeEach(() => {
    previous = process.env.MPM_GROOVES_DIR;
    root = scratch();
    process.env.MPM_GROOVES_DIR = root;
  });
  afterEach(() => {
    if (previous === undefined) delete process.env.MPM_GROOVES_DIR;
    else process.env.MPM_GROOVES_DIR = previous;
  });
  function pattern(path: string, pitch = 40) {
    const dir = join(root, path);
    mkdirSync(dir, { recursive: true });
    const file = join(dir, 'Example.mid');
    const data = encodeNotes(
      [{ pitch, beat: 1 / 3, length: 1 / 3, velocity: 115 }],
      { tempos: [{ beat: 0, bpm: 120 }], meters: [{ beat: 0, numerator: 4, denominator: 4 }] },
      960,
      9,
    );
    writeFileSync(file, data);
    return { file, data };
  }
  it('finds requested sections/feels and paginates without treating files as active libraries', () => {
    pattern('Modern Rock/02 Verse/01 Standard Backbeat');
    pattern('Modern Rock/02 Verse/02 Half-Time');
    pattern('Modern Rock/04 Chorus/01 Standard Backbeat');
    const result = referenceGrooves({ section: 'verse', feel: 'half-time' });
    expect(result).toMatchObject({
      available: true,
      matched: 1,
      totalFiles: 3,
      results: ['Modern Rock/02 Verse/02 Half-Time/Example.mid'],
      activePluginLibrary: 'not determined by these groove files',
    });
    expect(referenceGrooves({ limit: 1 })).toMatchObject({ nextOffset: 1 });
  });
  it('reads the real pattern as a reference while keeping user dynamics/grid rules separate', () => {
    const { file, data } = pattern('Modern Rock/02 Verse/01 Standard Backbeat');
    const result = referenceGrooves({ relativePath: 'Modern Rock/02 Verse/01 Standard Backbeat/Example.mid' });
    expect(result).toMatchObject({
      scope: 'source-reference-only',
      pattern: { tracks: [{ notes: [{ pitch: 40, velocity: 115 }] }] },
      observed: { onsetsOffStraight32: 1, onsetsOffTwelfthQuarter: 0 },
      rules: { quantization: expect.stringContaining('100%') },
      soundChecked: false,
    });
    expect(readFileSync(file)).toEqual(data);
  });
  it('refuses paths outside the reference library and reports a missing collection honestly', () => {
    const outside = join(scratch(), 'outside.mid');
    writeFileSync(outside, 'not a reference');
    expect(() => referenceGrooves({ relativePath: outside })).toThrow(/relative MIDI path/);
    process.env.MPM_GROOVES_DIR = join(root, 'missing');
    expect(referenceGrooves({})).toMatchObject({ available: false, reason: expect.stringContaining('does not exist') });
    delete process.env.MPM_GROOVES_DIR;
    expect(referenceGrooves({})).toMatchObject({ available: false, reason: expect.stringContaining('Ask the user') });
  });
});
