import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { encodeNotes, readMidi } from '@mpm/core/midi/midi-file.util.ts';

import { EZBASS, layoutFor, noteName } from '../data/layout.data.ts';
import { bassist } from '../index.ts';
import { cleanName, grooves, LIBRARY_ENV } from '../utils/grooves.util.ts';
import { validateBass } from '../utils/validate.util.ts';

const grid = { division: 16, triplet: false };
const timeline = { tempos: [{ beat: 0, bpm: 120 }], meters: [{ beat: 0, numerator: 4, denominator: 4 }] };
const note = (pitch: number, beat: number, length = 0.5, velocity = 100) => ({ pitch, beat, length, velocity });
const scratch = () => mkdtempSync(join(tmpdir(), 'mpm-bassist-'));
const codes = (notes: ReturnType<typeof note>[]) => validateBass(notes, grid, EZBASS).issues.map((i) => i.code);

describe('EZbass layout', () => {
  it('names notes like Toontrack (C3 = 60)', () => {
    expect([noteName(60), noteName(36), noteName(33)]).toEqual(['C3', 'C1', 'A0']);
  });

  it('plays plain notes A0–E4 and refuses key switches', () => {
    expect(validateBass([note(40, 0), note(43, 0.5)], grid, EZBASS)).toMatchObject({ valid: true, summary: { notes: 2, lowest: 'E1' } });
    for (const pitch of [23, 31, 16, 80]) expect(codes([note(pitch, 0)])).toEqual(['OUT_OF_RANGE']);
  });
});

describe('bass plugin ranges', () => {
  it("uses another plugin's own range when the user gives it", () => {
    const other = layoutFor({ low: 28, high: 60 });
    expect(validateBass([note(28, 0)], grid, other).valid).toBe(true);
    expect(validateBass([note(28, 0)], grid, EZBASS).valid).toBe(false);
  });
});

describe('bassist MIDI files', () => {
  it('writes a validated new file and nothing when validation fails', async () => {
    const tool = bassist()
      .tools()
      .find((t) => t.name === 'bass_write_midi');
    if (!tool) throw new Error('missing tool');
    const dir = scratch();
    const ok = join(dir, 'bass.mid');
    await expect(
      tool.run({
        operation: 'create',
        range: 'ezbass',
        outputPath: ok,
        channel: 1,
        ppq: 960,
        timeline,
        grid,
        notes: [note(40, 0), note(45, 1)],
      }),
    ).resolves.toMatchObject({ ok: true, written: true });
    expect(readMidi(ok).tracks[0]?.notes.map((n) => n.pitch)).toEqual([40, 45]);
    const bad = join(dir, 'bad.mid');
    await expect(
      tool.run({
        operation: 'create',
        range: 'ezbass',
        outputPath: bad,
        channel: 1,
        ppq: 960,
        timeline,
        grid,
        notes: [note(40, 0, 1), note(80, 0.5)],
      }),
    ).resolves.toMatchObject({ ok: false, written: false });
    expect(existsSync(bad)).toBe(false);
  });
});

describe('EZbass library grooves', () => {
  const previous = process.env[LIBRARY_ENV];
  afterEach(() => {
    if (previous === undefined) delete process.env[LIBRARY_ENV];
    else process.env[LIBRARY_ENV] = previous;
  });

  it('cleans Toontrack folder names', () => {
    expect(['055@Straight_4#4', '100@_Pop#Rock', '120-S747@1#8', '052-S355@Bridge'].map(cleanName)).toEqual([
      'Straight 4/4',
      'Pop/Rock',
      '1/8',
      'Bridge',
    ]);
  });

  it('searches by words and reads one groove with its switches', () => {
    const root = scratch();
    // Toontrack's layout: group headers are siblings of their members.
    const lib = join(root, '000500@EZbass');
    mkdirSync(join(lib, '100@_Pop#Rock'), { recursive: true });
    mkdirSync(join(lib, '105@Straight_4#4', '066-S010@_Ballad_66_BPM'), { recursive: true });
    const dir = join(lib, '105@Straight_4#4', '066-S012@Verse');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'Variation_01.mid'), encodeNotes([note(40, 0), note(27, 0, 0.0625), note(16, 0, 0.0625)], timeline, 960, 0));
    process.env[LIBRARY_ENV] = root;
    const found = grooves({ query: 'rock ballad verse' });
    expect(found).toMatchObject({ matched: 1, results: [{ name: 'Pop/Rock › Straight 4/4 › Ballad 66 BPM › Verse › Variation 01' }] });
    const path = 'results' in found ? found.results?.[0]?.relativePath : undefined;
    expect(grooves({ relativePath: path })).toMatchObject({
      observed: { bassNotes: 1, ignoredKeySwitches: 2 },
    });
    expect(() => grooves({ relativePath: '../x.mid' })).toThrow();
  });
});
