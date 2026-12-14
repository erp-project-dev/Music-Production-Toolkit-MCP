import { type Grid, gridStep, type MidiNote } from '@mpm/core/midi/midi-file.util.ts';
import { noteName } from '@mpm/core/midi/note-name.util.ts';

import { COMFORT_SPAN, MAX_FRET, MAX_SPAN, TUNINGS, USUAL_FRETS } from '../data/tunings.data.ts';
import type { Fingering, GuitarIssue, GuitarPart, GuitarValidation, Tuning, TuningChoice } from '../types/guitar.interface.ts';

import { bestFingering, spanOf, tab } from './fretboard.util.ts';

const EPS = 1e-7;
const onGrid = (beat: number, step: number) => Math.abs(beat / step - Math.round(beat / step)) < EPS;

/** The tuning a choice means: a known one, or the user's own open strings (lowest first). */
export function tuningOf(choice: TuningChoice): Tuning {
  if (typeof choice === 'string') return TUNINGS[choice];
  return { id: 'custom', name: `custom (${choice.strings.map(noteName).join(' ')})`, strings: [...choice.strings].sort((a, b) => a - b) };
}

/**
 * Checks a guitar part before anything is written: every note on the
 * fretboard of the chosen tuning, on the grid, and every set of notes sounding
 * together playable by one hand (one note per string, a reachable stretch).
 * Returns the fingering found for each chord. It never moves or rewrites notes.
 */
export function validateGuitar(notes: readonly MidiNote[], grid: Grid, part: GuitarPart, choice: TuningChoice): GuitarValidation {
  const tuning = tuningOf(choice);
  const { strings } = tuning;
  const issues: GuitarIssue[] = [];
  const warnings: string[] = [];
  const add = (code: string, message: string, idx: number[]) => issues.push({ code, message, notes: idx });
  const low = Math.min(...strings);
  const high = Math.max(...strings) + MAX_FRET;
  const step = gridStep(grid);
  notes.forEach((n, i) => {
    if (n.pitch < low || n.pitch > high)
      add('OUT_OF_RANGE', `${noteName(n.pitch)} (${n.pitch}) is not on a guitar in ${tuning.name} (${noteName(low)}–${noteName(high)}).`, [
        i,
      ]);
    if (!onGrid(n.beat, step)) add('OFF_GRID', `Note ${i} does not start on the requested grid.`, [i]);
    if (!onGrid(n.beat + n.length, step)) add('OFF_GRID_END', `Note ${i} does not end on the requested grid.`, [i]);
  });

  const fingerings: Fingering[] = [];
  let stretches = 0,
    highFrets = 0,
    doubleStops = 0;
  const onsets = [...new Set(notes.map((n) => n.beat))].sort((a, b) => a - b);
  for (const beat of onsets) {
    const idx = notes.flatMap((n, i) => (n.beat <= beat + EPS && n.beat + n.length > beat + EPS ? [i] : []));
    const pitches = idx.map((i) => notes[i]?.pitch ?? 0).filter((p) => p >= low && p <= high);
    if (pitches.length !== idx.length) continue;
    if (idx.length > strings.length) {
      add(
        'TOO_MANY_NOTES',
        `${idx.length} notes sound at beat ${beat}: a ${strings.length}-string guitar plays ${strings.length} at most.`,
        idx,
      );
      continue;
    }
    const frets = bestFingering(pitches, strings, MAX_FRET);
    if (!frets) {
      add('UNPLAYABLE', `At beat ${beat}, ${pitches.map(noteName).join(' ')} cannot be played one note per string in ${tuning.name}.`, idx);
      continue;
    }
    const span = spanOf(frets);
    if (span > MAX_SPAN)
      add('STRETCH', `At beat ${beat} the hand would span ${span + 1} frets (${tab(frets)}): no hand reaches that.`, idx);
    else if (span > COMFORT_SPAN) stretches++;
    if (frets.some((f) => f !== null && f > USUAL_FRETS)) highFrets++;
    if (part === 'lead' && idx.length > 1) doubleStops++;
    if (idx.length > 1) fingerings.push({ beat, frets, tab: tab(frets) });
  }
  if (stretches) warnings.push(`${stretches} chord(s) stretch over ${COMFORT_SPAN + 1} frets: playable, but hard.`);
  if (highFrets) warnings.push(`${highFrets} moment(s) above fret ${USUAL_FRETS}: many guitars stop there.`);
  if (doubleStops) warnings.push(`${doubleStops} moment(s) with more than one note in a lead part: double stops only when asked.`);
  warnings.push('Plain notes only (no bends, slides, palm mutes or strums as articulations). MIDI validation only: no sound was checked.');
  const pitches = notes.map((n) => n.pitch);
  return {
    valid: issues.length === 0,
    part,
    tuning: tuning.name,
    issues,
    warnings,
    fingerings,
    summary: {
      notes: notes.length,
      lowest: pitches.length ? noteName(Math.min(...pitches)) : null,
      highest: pitches.length ? noteName(Math.max(...pitches)) : null,
    },
    soundChecked: false,
  };
}
