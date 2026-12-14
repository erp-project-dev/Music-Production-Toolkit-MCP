import { describe, expect, it } from 'vitest';

import { noteName } from '@mpm/core/midi/note-name.util.ts';

import type { BassLayout } from '../types/bass.interface.ts';
import { validateBass } from '../utils/validate.util.ts';

const layout: BassLayout = { engine: 'Plain Bass', playable: { low: 28, high: 67 }, usualLow: 36 };
const grid = { division: 16, triplet: false };
const n = (pitch: number, beat = 0, length = 1) => ({ pitch, beat, length, velocity: 100 });
const codes = (notes: ReturnType<typeof n>[]) => validateBass(notes, grid, layout).issues.map((i) => i.code);

describe('validateBass with any engine layout', () => {
  it('names notes with C3 = 60', () => {
    expect([noteName(60), noteName(36), noteName(21)]).toEqual(['C3', 'C1', 'A-1']);
  });

  it('accepts plain notes in range on the grid and names the engine', () => {
    const r = validateBass([n(40), n(43, 1)], grid, layout);
    expect(r).toMatchObject({ valid: true, summary: { notes: 2, lowest: 'E1', highest: 'G1' } });
    expect(r.warnings.join(' ')).toContain('Plain Bass');
  });

  it('refuses notes out of range, off the grid and repeated while held', () => {
    expect(codes([n(27)])).toEqual(['OUT_OF_RANGE']);
    expect(codes([n(40, 0.1)])).toEqual(['OFF_GRID', 'OFF_GRID_END']);
    expect(codes([n(40, 0, 2), n(40, 1)])).toEqual(['DUPLICATE']);
  });

  it('warns about overlaps and notes below the usual low', () => {
    const w = validateBass([n(30, 0, 1), n(45, 0.5, 1)], grid, layout).warnings.join(' ');
    expect(w).toMatch(/overlapping/);
    expect(w).toMatch(/below C1/);
  });
});
