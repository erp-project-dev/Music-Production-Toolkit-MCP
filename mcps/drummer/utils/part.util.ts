import type { Grid } from '@mpm/core/midi/midi-file.util.ts';

import type { PieceNote } from '../types/kit.interface.ts';

import { drumMap, kitMap, resolve } from './kit-map.util.ts';
import { type VelocityPolicy, validateDrums } from './validate.util.ts';

/** A part composed with pieces, mapped to the chosen plugin and checked: what both the validate and write tools do first. */
export function checkPart(notes: readonly PieceNote[], mapId: string, grid: Grid, policy: VelocityPolicy) {
  const map = kitMap(mapId);
  const resolved = resolve(notes, map);
  const validation = validateDrums(resolved.notes, drumMap(map), grid, policy, map.name);
  for (const m of resolved.missing)
    validation.issues.push({
      code: 'NOT_IN_MAP',
      message: `${map.name} has no ${m.piece} and nothing close to it. Use another piece or another map.`,
      notes: m.notes,
    });
  validation.valid = validation.issues.length === 0;
  validation.warnings.unshift(...resolved.substitutions);
  return { map: map.id, valid: validation.valid, notes: resolved.notes, substitutions: resolved.substitutions, validation };
}
