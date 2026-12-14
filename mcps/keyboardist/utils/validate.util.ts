import { type Grid, gridStep, type MidiNote } from '@mpm/core/midi/midi-file.util.ts';
import { noteName } from '@mpm/core/midi/note-name.util.ts';

import type { KeysLayout } from '../types/keys.interface.ts';

/** More simultaneous notes than two hands can play. */
export const MAX_AT_ONCE = 10;

const EPS = 1e-7;

export interface KeysIssue {
  code: string;
  message: string;
  notes: number[];
}
export interface KeysValidation {
  valid: boolean;
  issues: KeysIssue[];
  warnings: string[];
  summary: { notes: number; lowest: string | null; highest: string | null };
  soundChecked: false;
}

/**
 * Checks keys MIDI. With a grid, every start must be on it: that is the composed
 * part, before humanizing. Without one (the humanized or read-back part) only
 * range and repeats are checked. It never moves or rewrites notes.
 */
export function validateKeys(notes: readonly MidiNote[], grid: Grid | null, layout: KeysLayout): KeysValidation {
  const { range } = layout;
  const issues: KeysIssue[] = [];
  const warnings: string[] = [];
  const add = (code: string, message: string, idx: number[]) => issues.push({ code, message, notes: idx });
  const step = grid ? gridStep(grid) : null;
  notes.forEach((n, i) => {
    if (n.pitch < range.low || n.pitch > range.high)
      add(
        'OUT_OF_RANGE',
        `${noteName(n.pitch)} (${n.pitch}) is outside ${layout.engine}'s range (${noteName(range.low)}–${noteName(range.high)}).`,
        [i],
      );
    if (step && Math.abs(n.beat / step - Math.round(n.beat / step)) > EPS)
      add('OFF_GRID', `Note ${i} does not start on the requested grid. Compose on the grid; humanizing comes after.`, [i]);
  });
  const sorted = notes.map((n, i) => ({ n, i })).sort((a, b) => a.n.beat - b.n.beat);
  const open = new Map<number, { end: number; i: number }>();
  for (const { n, i } of sorted) {
    const prev = open.get(n.pitch);
    if (prev && n.beat < prev.end - EPS) add('DUPLICATE', `${noteName(n.pitch)} starts again while it is still held.`, [prev.i, i]);
    open.set(n.pitch, { end: Math.max(prev?.end ?? 0, n.beat + n.length), i });
  }
  // Sweep starts and ends: how many notes sound at each start.
  const events = notes.flatMap((n) => [
    { at: n.beat, d: 1 },
    { at: n.beat + n.length - EPS, d: -1 },
  ]);
  events.sort((a, b) => a.at - b.at || a.d - b.d);
  let sounding = 0;
  let crowded = 0;
  for (const e of events) {
    sounding += e.d;
    if (e.d > 0 && sounding > MAX_AT_ONCE) crowded++;
  }
  if (crowded) warnings.push(`${crowded} moment(s) hold more than ${MAX_AT_ONCE} notes: more than two hands can play.`);
  warnings.push(
    `Basic playing: plain notes, no pedal; notes ring for their written length. MIDI validation is not listening in ${layout.engine}; no sound was checked.`,
  );
  const pitches = notes.map((n) => n.pitch);
  return {
    valid: issues.length === 0,
    issues,
    warnings,
    summary: {
      notes: notes.length,
      lowest: pitches.length ? noteName(Math.min(...pitches)) : null,
      highest: pitches.length ? noteName(Math.max(...pitches)) : null,
    },
    soundChecked: false,
  };
}
