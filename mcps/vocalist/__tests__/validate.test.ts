import { describe, expect, it } from 'vitest';

import { validateVocal } from '../utils/validate.util.ts';

const grid = { division: 16, triplet: false };
const n = (pitch: number, beat = 0, length = 1) => ({ pitch, beat, length, velocity: 100 });
const tenor = { type: 'tenor' } as const;
const codes = (notes: ReturnType<typeof n>[]) => validateVocal(notes, grid, 'lead', tenor).issues.map((i) => i.code);

describe('validateVocal', () => {
  it('accepts a singable tenor line', () => {
    const r = validateVocal([n(55, 0), n(57, 1), n(59, 2)], grid, 'lead', tenor);
    expect(r).toMatchObject({ valid: true, voice: 'tenor', summary: { notes: 3, lowest: 'G2', highest: 'B2' } });
  });

  it('refuses notes the voice cannot reach, off the grid, two at once and leaps over an octave', () => {
    expect(codes([n(80)])).toEqual(['OUT_OF_RANGE']);
    expect(codes([n(55, 0.1)])).toEqual(['OFF_GRID', 'OFF_GRID_END']);
    expect(codes([n(55, 0, 2), n(57, 1)])).toEqual(['TWO_NOTES']);
    expect(codes([n(48, 0), n(62, 1)])).toEqual(['LEAP']);
  });

  it('warns about edges of the range and phrases with no breath', () => {
    const edge = validateVocal([n(71)], grid, 'lead', tenor).warnings.join(' ');
    expect(edge).toMatch(/comfortable/);
    const long = Array.from({ length: 12 }, (_, i) => n(55, i));
    expect(validateVocal(long, grid, 'lead', tenor).warnings.join(' ')).toMatch(/No breath/);
  });

  it("uses the singer's own range as the limit", () => {
    const r = validateVocal([n(60), n(66, 1)], grid, 'lead', { custom: { low: 50, high: 64 } });
    expect(r.issues.map((i) => i.code)).toEqual(['OUT_OF_RANGE']);
    expect(r.voice).toBe('custom D2–E3');
  });

  it('checks a harmony against the lead', () => {
    const lead = [n(60, 0), n(62, 1)];
    const w = validateVocal([n(61, 0), n(62, 1)], grid, 'harmony', tenor, lead).warnings.join(' ');
    expect(w).toMatch(/clash/);
    expect(w).toMatch(/same pitch/);
  });
});
