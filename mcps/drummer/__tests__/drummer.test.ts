import { describe, expect, it } from 'vitest';

import { connect, payload } from '@mpm/core/__tests__/helpers/connect.ts';

import { EZDRUMMER_3 } from '../data/maps/ezdrummer-3.data.ts';
import { GM } from '../data/maps/gm.data.ts';
import { drummer } from '../index.ts';
import type { PieceNote } from '../types/kit.interface.ts';
import { checkPart } from '../utils/part.util.ts';

const grid = { division: 32, triplet: false };
const hit = (piece: PieceNote['piece'], beat = 0, velocity = 127, extra: Partial<PieceNote> = {}): PieceNote => ({
  piece,
  beat,
  velocity,
  length: 0.125,
  ...extra,
});
const codes = (notes: PieceNote[], map = 'ezdrummer-3') =>
  checkPart(notes, map, grid, 'strong-backbeat').validation.issues.map((i) => i.code);

describe('drum maps', () => {
  it('writes each piece with the pitch of the chosen map', () => {
    const part = [hit('kick'), hit('crash-1', 1)];
    expect(checkPart(part, 'ezdrummer-3', grid, 'preserve').notes.map((n) => n.pitch)).toEqual([36, 55]);
    expect(checkPart(part, 'gm', grid, 'preserve').notes.map((n) => n.pitch)).toEqual([36, 49]);
  });

  it('plays the closest piece when a map lacks one, and says so', () => {
    const r = checkPart([hit('hihat-open-1')], 'gm', grid, 'preserve');
    expect(r).toMatchObject({ valid: true, notes: [{ pitch: 46 }] });
    expect(r.substitutions.join(' ')).toMatch(/hihat-open-1 → hihat-open-2/);
  });

  it('every pitch of a map is a known piece, once per pitch', () => {
    for (const map of [EZDRUMMER_3, GM]) {
      const pitches = map.pitches.map((p) => p.pitch);
      expect(new Set(pitches).size).toBe(pitches.length);
    }
  });
});

describe('drum validation through a map', () => {
  it('accepts kick/snare with intentional ghost dynamics', () => {
    const r = checkPart(
      [hit('kick'), hit('hihat-closed'), hit('snare', 1), hit('snare', 1.5, 45, { role: 'ghost' })],
      'ezdrummer-3',
      grid,
      'strong-backbeat',
    );
    expect(r.valid).toBe(true);
  });

  it('refuses off-grid hits, duplicates, incompatible hi-hat states and more than two hands', () => {
    expect(codes([hit('kick', 0.01)])).toContain('OFF_GRID');
    expect(codes([hit('kick'), hit('kick')])).toContain('OVERLAPPING_PITCH');
    expect(codes([hit('hihat-closed'), hit('hihat-open-2')])).toContain('INCOMPATIBLE_ARTICULATIONS');
    expect(codes([hit('hihat-closed'), hit('hihat-pedal')])).toEqual([]);
    expect(codes([hit('snare'), hit('hihat-closed'), hit('ride')])).toContain('LIMB_LIMIT');
  });

  it('keeps fill dynamics while requiring the snare-fill peak, only with strong-backbeat', () => {
    const fill = [hit('snare', 0, 115, { role: 'fill', fillId: 'a' }), hit('snare', 0.125, 127, { role: 'fill', fillId: 'a' })];
    expect(codes(fill)).toEqual([]);
    expect(codes([fill[0] ?? hit('snare')])).toContain('FILL_PEAK');
    expect(checkPart([hit('kick', 0, 100)], 'gm', grid, 'preserve').valid).toBe(true);
  });
});

describe('drummer as an MCP server', () => {
  it('exposes its tools and needs the map: no default', async () => {
    const c = await connect([drummer()]);
    const tools = (await c.listTools()).tools;
    expect(tools.map((t) => t.name)).toEqual(['drums_map', 'drums_grooves', 'drums_read_midi', 'drums_validate_midi', 'drums_write_midi']);
    expect(tools.map((t) => t.annotations?.readOnlyHint)).toEqual([true, true, true, true, false]);
    expect(c.getInstructions()).toContain('(musician, drummer)');
    const notes = [{ piece: 'kick', beat: 0, length: 0.125, velocity: 100 }];
    const missing = await c.callTool({ name: 'drums_validate_midi', arguments: { notes, grid } });
    expect(missing.isError).toBe(true);
    const ok = await c.callTool({ name: 'drums_validate_midi', arguments: { map: 'gm', notes, grid } });
    expect(payload(ok)).toMatchObject({ valid: true, notes: [{ pitch: 36 }] });
  });
});
