import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { readMidi } from '@mpm/core/midi/midi-file.util.ts';

import { GUITAR_COMPOSITION } from '../data/composition.data.ts';
import { guitarist } from '../index.ts';
import { GUITAR_PARTS } from '../types/guitar.interface.ts';
import { validateGuitar } from '../utils/validate.util.ts';

const grid = { division: 16, triplet: false };
const timeline = { tempos: [{ beat: 0, bpm: 120 }], meters: [{ beat: 0, numerator: 4, denominator: 4 }] };
const n = (pitch: number, beat = 0, length = 1) => ({ pitch, beat, length, velocity: 100 });
const chord = (pitches: number[], beat = 0) => pitches.map((p) => n(p, beat));
const codes = (notes: ReturnType<typeof n>[], tuning: Parameters<typeof validateGuitar>[3] = 'standard') =>
  validateGuitar(notes, grid, 'rhythm', tuning).issues.map((i) => i.code);

describe('guitar on the fretboard', () => {
  it('finds the fingering of open and power chords', () => {
    const e = validateGuitar(chord([40, 47, 52, 56, 59, 64]), grid, 'rhythm', 'standard');
    expect(e).toMatchObject({ valid: true, fingerings: [{ tab: '022100' }] });
    expect(validateGuitar(chord([43, 50, 55]), grid, 'rhythm', 'standard').fingerings[0]?.tab).toBe('355xxx');
  });

  it('follows the tuning: drop D plays a one-finger power chord', () => {
    expect(validateGuitar(chord([38, 45, 50]), grid, 'rhythm', 'drop-d').fingerings[0]?.tab).toBe('000xxx');
    expect(codes([n(38)])).toEqual(['OUT_OF_RANGE']);
    expect(codes([n(33)], 'seven-drop-a')).toEqual([]);
  });

  it('refuses chords no hand can play', () => {
    expect(codes(chord([40, 41]))).toEqual(['UNPLAYABLE']);
    expect(codes(chord([40, 45, 50, 55, 59, 64, 69]))).toEqual(['TOO_MANY_NOTES']);
    expect(codes(chord([41, 73]))).toEqual(['STRETCH']);
    expect(codes([n(40, 0.1)])).toEqual(['OFF_GRID', 'OFF_GRID_END']);
  });

  it('uses the open strings the user gives', () => {
    const r = validateGuitar(chord([36, 43, 48]), grid, 'rhythm', { strings: [36, 43, 48, 53, 57, 62] });
    expect(r).toMatchObject({ valid: true, fingerings: [{ tab: '000xxx' }] });
  });

  it.each(GUITAR_PARTS)('%s has criteria for every standard section', (part) => {
    expect(Object.keys(GUITAR_COMPOSITION[part].sections)).toEqual(['intro', 'verse', 'pre-chorus', 'chorus', 'bridge', 'solo', 'outro']);
  });
});

describe('guitarist MIDI files', () => {
  const tool = (name: string) => {
    const t = guitarist()
      .tools()
      .find((x) => x.name === name);
    if (!t) throw new Error(`missing ${name}`);
    return t;
  };

  it('needs the tuning: no default', async () => {
    await expect(async () => tool('guitar_validate_midi').run({ part: 'rhythm', notes: [n(40)], grid })).rejects.toThrow();
  });

  it('writes a playable part and nothing when a chord cannot be played', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'mpm-guitarist-'));
    const base = { operation: 'create', channel: 1, ppq: 960, timeline, grid, part: 'rhythm', tuning: 'standard' };
    const ok = join(dir, 'riff.mid');
    await expect(tool('guitar_write_midi').run({ ...base, outputPath: ok, notes: chord([40, 47, 52]) })).resolves.toMatchObject({
      ok: true,
      written: true,
    });
    expect(readMidi(ok).tracks[0]?.notes).toHaveLength(3);
    const bad = join(dir, 'bad.mid');
    await expect(tool('guitar_write_midi').run({ ...base, outputPath: bad, notes: chord([40, 41]) })).resolves.toMatchObject({
      ok: false,
      written: false,
    });
    expect(existsSync(bad)).toBe(false);
  });
});
