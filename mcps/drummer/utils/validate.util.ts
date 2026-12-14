import { type Grid, gridStep } from '@mpm/core/midi/midi-file.util.ts';

import type { DrumMap, DrumNote, DrumValidation, ValidationIssue } from '../types/drums.interface.ts';

const EPS = 1e-7;

export type VelocityPolicy = 'strong-backbeat' | 'preserve';

/**
 * Drum rules for any engine, given its map: grid, overlaps, limbs, incompatible
 * articulations and the velocity policy. No quantizing or velocity rewriting:
 * problems are reported before any write.
 */
export function validateDrums<M extends DrumMap>(
  notes: readonly DrumNote[],
  map: M,
  grid: Grid,
  velocityPolicy: VelocityPolicy,
  engine: string,
): DrumValidation<M> {
  const issues: ValidationIssue[] = [];
  const add = (code: string, message: string, indices: number[]) => issues.push({ code, message, notes: indices });
  const byPitch = new Map(map.entries.map((e) => [e.pitch, e]));
  const groups = new Map<string, number[]>();
  const lastEnd = new Map<number, { end: number; index: number }>();
  const fills = new Map<string, { indices: number[]; max: number }>();
  const step = gridStep(grid);
  const sorted = notes.map((note, index) => ({ note, index })).sort((a, b) => a.note.beat - b.note.beat || a.note.pitch - b.note.pitch);
  for (const { note: n, index } of sorted) {
    const entry = byPitch.get(n.pitch);
    if (!entry) add('NOT_IN_MAP', `Pitch ${n.pitch} is not in the map. Use a pitch from the map.`, [index]);
    if (
      Math.abs(n.beat / step - Math.round(n.beat / step)) > EPS ||
      Math.abs((n.beat + n.length) / step - Math.round((n.beat + n.length) / step)) > EPS
    )
      add('OFF_GRID', 'Note start and end must lie on the exact requested binary/triplet grid; velocity variation must not move timing.', [
        index,
      ]);
    const previous = lastEnd.get(n.pitch);
    if (previous && n.beat < previous.end - EPS)
      add('OVERLAPPING_PITCH', 'Duplicate or overlapping notes on the same pitch create ambiguous/repeated triggers.', [
        previous.index,
        index,
      ]);
    lastEnd.set(n.pitch, { end: Math.max(previous?.end ?? 0, n.beat + n.length), index });
    const key = (Math.round(n.beat / EPS) * EPS).toFixed(7);
    const group = groups.get(key) ?? [];
    group.push(index);
    groups.set(key, group);
    if (velocityPolicy === 'strong-backbeat' && (entry?.family === 'kick' || entry?.family === 'snare')) {
      if ((n.role === 'main' || n.role === undefined) && n.velocity !== 127)
        add(
          'MAIN_VELOCITY_OR_ROLE',
          'Main groove kick/snare should be 127. If this is an intentional ghost or fill, mark its role rather than flattening dynamics.',
          [index],
        );
      if (n.role === 'ghost' && n.velocity === 127)
        add('GHOST_DYNAMICS', 'A ghost note at the full main accent loses its intended dynamic function.', [index]);
      if (n.role === 'fill' && entry.family === 'snare') {
        if (!n.fillId) add('FILL_ID_REQUIRED', 'Name the fill to validate its accent peak without changing other fills.', [index]);
        if (n.velocity < 115)
          add('SNARE_FILL_VELOCITY', 'Strong snare fill hits should be 115–127; identify intentional quieter ghosts separately.', [index]);
        if (n.fillId) {
          const fill = fills.get(n.fillId) ?? { indices: [], max: 0 };
          fill.indices.push(index);
          fill.max = Math.max(fill.max, n.velocity);
          fills.set(n.fillId, fill);
        }
      }
    }
  }
  for (const indices of groups.values()) {
    const entries = indices.flatMap((index) => {
      const n = notes[index];
      const e = n ? byPitch.get(n.pitch) : undefined;
      return e ? [{ index, entry: e }] : [];
    });
    if (entries.filter((e) => e.entry.limb === 'hand').length > 2 || entries.filter((e) => e.entry.limb === 'foot').length > 2)
      add(
        'LIMB_LIMIT',
        'Simultaneous hits exceed two hands or two feet. A second kick must alternate in time, not duplicate the same hit.',
        indices,
      );
    for (const family of ['snare', 'hi-hat', 'tom', 'cymbal'] as const) {
      const hits = entries.filter((e) => e.entry.family === family);
      const slots = new Map<string, number[]>();
      for (const hit of hits) slots.set(hit.entry.piece, [...(slots.get(hit.entry.piece) ?? []), hit.index]);
      for (const [piece, slotsAtOnce] of slots)
        if (slotsAtOnce.length > 1) {
          const pieces = hits.filter((h) => h.entry.piece === piece);
          const closedPedalAndTip =
            family === 'hi-hat' &&
            pieces.length === 2 &&
            pieces.every((h) => /closed/i.test(h.entry.articulation)) &&
            pieces.some((h) => h.entry.limb === 'foot') &&
            pieces.some((h) => h.entry.limb === 'hand');
          if (!closedPedalAndTip)
            add(
              'INCOMPATIBLE_ARTICULATIONS',
              `Multiple incompatible articulations of ${piece} occur at once. Choose an intentional compatible performance instead.`,
              slotsAtOnce,
            );
        }
    }
  }
  for (const fill of fills.values())
    if (fill.max !== 127)
      add('FILL_PEAK', 'Each snare fill needs one maximum accent at 127; retain its other dynamic levels.', fill.indices);
  return {
    valid: issues.length === 0,
    issues,
    warnings: [
      map.warning,
      `MIDI validation is not audible verification in ${engine}. No listening is claimed.`,
      'Timing is exact; limb checks cover simultaneous hits, not every biomechanical transition or musical decision.',
    ],
    map,
    soundChecked: false,
  };
}
