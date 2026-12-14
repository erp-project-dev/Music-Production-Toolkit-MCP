import { type Grid, gridStep, type MidiNote } from '@mpm/core/midi/midi-file.util.ts';
import { noteName } from '@mpm/core/midi/note-name.util.ts';

import type { BassIssue, BassLayout, BassValidation } from '../types/bass.interface.ts';

const EPS = 1e-7;
const onGrid = (beat: number, step: number) => Math.abs(beat / step - Math.round(beat / step)) < EPS;

/**
 * Checks a bass line before anything is written: plain notes in the engine's
 * range, on the grid, one string line (overlaps play legato: a warning). It
 * never moves, quantizes or rewrites notes.
 */
export function validateBass(notes: readonly MidiNote[], grid: Grid, layout: BassLayout): BassValidation {
  const { playable, usualLow } = layout;
  const issues: BassIssue[] = [];
  const warnings: string[] = [];
  const add = (code: string, message: string, idx: number[]) => issues.push({ code, message, notes: idx });
  const step = gridStep(grid);
  notes.forEach((n, i) => {
    if (n.pitch < playable.low || n.pitch > playable.high)
      add(
        'OUT_OF_RANGE',
        `${noteName(n.pitch)} (${n.pitch}) is outside the playable range (${noteName(playable.low)}–${noteName(playable.high)}). Only plain notes are written.`,
        [i],
      );
    if (!onGrid(n.beat, step)) add('OFF_GRID', `Note ${i} does not start on the requested grid.`, [i]);
    if (!onGrid(n.beat + n.length, step)) add('OFF_GRID_END', `Note ${i} does not end on the requested grid.`, [i]);
  });
  let overlaps = 0;
  const sorted = notes.map((n, i) => ({ n, i })).sort((a, b) => a.n.beat - b.n.beat);
  for (let a = 0; a < sorted.length; a++)
    for (let b = a + 1; b < sorted.length; b++) {
      const x = sorted[a],
        y = sorted[b];
      if (!x || !y) continue;
      if (y.n.beat >= x.n.beat + x.n.length - EPS) break;
      if (x.n.pitch === y.n.pitch) add('DUPLICATE', `${noteName(x.n.pitch)} overlaps itself.`, [x.i, y.i]);
      else overlaps++;
    }
  if (overlaps) warnings.push(`${overlaps} overlapping note pair(s) play as one line (legato). A bass line is one note at a time.`);
  const low = notes.filter((n) => n.pitch < usualLow && n.pitch >= playable.low);
  if (low.length)
    warnings.push(
      `${low.length} note(s) below ${noteName(usualLow)} (${usualLow}). Many basses start at C1 or E1: check the loaded bass and its tuning.`,
    );
  warnings.push(`MIDI validation is not listening in ${layout.engine}. No sound was checked.`);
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
