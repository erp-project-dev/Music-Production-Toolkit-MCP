import { MpmError } from '@mpm/core/errors/mpm.error.ts';

import { KIT } from '../data/kit.data.ts';
import { MAPS } from '../data/maps.data.ts';
import type { DrumMap, DrumNote } from '../types/drums.interface.ts';
import type { KitMap, PieceId, PieceNote } from '../types/kit.interface.ts';

export function kitMap(id: string): KitMap {
  const map = MAPS.find((m) => m.id === id);
  if (!map) throw new MpmError('INVALID_INPUT', `Unknown drum map "${id}".`, `Maps: ${MAPS.map((m) => m.id).join(', ')}.`);
  return map;
}

/** The map as the validator reads it: each pitch with its piece, articulation, family and limb. */
export function drumMap(map: KitMap): DrumMap {
  return {
    warning: map.warning,
    entries: map.pitches.map(({ pitch, piece }) => {
      const { fallback: _fallback, ...info } = KIT[piece];
      return { pitch, ...info };
    }),
  };
}

/** The pitch a piece is written with in this map, following fallbacks; null when nothing close exists. */
export function pitchOf(map: KitMap, piece: PieceId): { pitch: number; played: PieceId } | null {
  const seen = new Set<PieceId>();
  for (let p: PieceId | undefined = piece; p && !seen.has(p); p = KIT[p].fallback) {
    seen.add(p);
    const found = map.pitches.find((e) => e.piece === p);
    if (found) return { pitch: found.pitch, played: p };
  }
  return null;
}

export interface Resolved {
  notes: DrumNote[];
  /** Pieces the map lacks, played as the closest one. */
  substitutions: string[];
  /** Pieces with nothing close in the map: nothing is written. */
  missing: { piece: PieceId; notes: number[] }[];
}

/** Composed pieces to the pitches of the chosen map. Every substitution is reported; nothing is guessed. */
export function resolve(notes: readonly PieceNote[], map: KitMap): Resolved {
  const out: DrumNote[] = [];
  const subs = new Map<string, number>();
  const missing = new Map<PieceId, number[]>();
  notes.forEach((n, i) => {
    const found = pitchOf(map, n.piece);
    if (!found) {
      missing.set(n.piece, [...(missing.get(n.piece) ?? []), i]);
      return;
    }
    if (found.played !== n.piece) {
      const key = `${n.piece} → ${found.played}`;
      subs.set(key, (subs.get(key) ?? 0) + 1);
    }
    const { piece: _piece, ...rest } = n;
    out.push({ ...rest, pitch: found.pitch });
  });
  return {
    notes: out,
    substitutions: [...subs].map(([k, count]) => `${k} (${count} note(s)): ${map.name} has no ${k.split(' → ')[0]}.`),
    missing: [...missing].map(([piece, idx]) => ({ piece, notes: idx })),
  };
}

/** Pitches read from a file to pieces of a map; unknown pitches stay as pitches. */
export function piecesOf(map: KitMap): Map<number, PieceId> {
  return new Map(map.pitches.map((e) => [e.pitch, e.piece]));
}
