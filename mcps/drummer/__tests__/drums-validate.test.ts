import { describe, expect, it } from 'vitest';

import type { DrumMap } from '../types/drums.interface.ts';
import { validateDrums } from '../utils/validate.util.ts';

// A made-up engine: the rules come from the map, not from any one product.
const map: DrumMap = {
  warning: 'test map',
  entries: [
    { pitch: 35, piece: 'Kick', articulation: 'Hit', limb: 'foot', family: 'kick' },
    { pitch: 40, piece: 'Snare', articulation: 'Center', limb: 'hand', family: 'snare' },
    { pitch: 60, piece: 'Hat', articulation: 'Closed', limb: 'hand', family: 'hi-hat' },
    { pitch: 61, piece: 'Hat', articulation: 'Open', limb: 'hand', family: 'hi-hat' },
  ],
};
const grid = { division: 16, triplet: false };
const n = (pitch: number, beat = 0) => ({ pitch, beat, length: 0.25, velocity: 100 });

describe('validateDrums with any engine map', () => {
  it('accepts pitches of the given map and names the engine', () => {
    const r = validateDrums([n(35), n(60), n(40, 1)], map, grid, 'preserve', 'Some Engine');
    expect(r.valid).toBe(true);
    expect(r.map).toBe(map);
    expect(r.warnings.join(' ')).toContain('Some Engine');
  });

  it('refuses pitches outside the map and incompatible articulations of one piece', () => {
    expect(validateDrums([n(36)], map, grid, 'preserve', 'X').issues.map((i) => i.code)).toEqual(['NOT_IN_MAP']);
    expect(validateDrums([n(60), n(61)], map, grid, 'preserve', 'X').issues.map((i) => i.code)).toEqual(['INCOMPATIBLE_ARTICULATIONS']);
  });
});
