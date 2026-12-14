import { type Grid, gridStep, type MidiNote } from '@mpm/core/midi/midi-file.util.ts';
import { noteName } from '@mpm/core/midi/note-name.util.ts';

import { VOICES } from '../data/voices.data.ts';
import type { PitchRange, VocalIssue, VocalPart, VocalValidation, VoiceChoice } from '../types/vocal.interface.ts';

const EPS = 1e-7;
const onGrid = (beat: number, step: number) => Math.abs(beat / step - Math.round(beat / step)) < EPS;
const span = (r: PitchRange) => `${noteName(r.low)}–${noteName(r.high)}`;

/** Widest leap a singer is asked for: an octave. */
export const MAX_LEAP = 12;
/** Longest stretch with no rest of at least BREATH beats. */
export const MAX_PHRASE_BEATS = 8;
export const BREATH = 0.25;

/** The ranges a choice means: a voice type's, or the singer's own (comfortable = limit). */
export function voiceRanges(voice: VoiceChoice): { name: string; comfortable: PitchRange; extremes: PitchRange } {
  if ('type' in voice) {
    const v = VOICES[voice.type];
    return { name: v.type, comfortable: v.comfortable, extremes: v.extremes };
  }
  return { name: `custom ${span(voice.custom)}`, comfortable: voice.custom, extremes: voice.custom };
}

/**
 * Checks a vocal line before anything is written: one singer, one note at a
 * time, inside the chosen voice, on the grid, with singable leaps and room to
 * breathe. With the lead, a harmony or backing line is checked against it. It
 * never moves or rewrites notes.
 */
export function validateVocal(
  notes: readonly MidiNote[],
  grid: Grid,
  part: VocalPart,
  voice: VoiceChoice,
  lead: readonly MidiNote[] = [],
): VocalValidation {
  const ranges = voiceRanges(voice);
  const issues: VocalIssue[] = [];
  const warnings: string[] = [];
  const add = (code: string, message: string, idx: number[]) => issues.push({ code, message, notes: idx });
  if (ranges.comfortable.low >= ranges.comfortable.high)
    add('INVALID_RANGE', 'The custom range must go from a lower to a higher note.', []);
  const step = gridStep(grid);
  let outside = 0;
  notes.forEach((n, i) => {
    if (n.pitch < ranges.extremes.low || n.pitch > ranges.extremes.high)
      add('OUT_OF_RANGE', `${noteName(n.pitch)} (${n.pitch}) is outside what a ${ranges.name} voice reaches (${span(ranges.extremes)}).`, [
        i,
      ]);
    else if (n.pitch < ranges.comfortable.low || n.pitch > ranges.comfortable.high) outside++;
    if (!onGrid(n.beat, step)) add('OFF_GRID', `Note ${i} does not start on the requested grid.`, [i]);
    if (!onGrid(n.beat + n.length, step)) add('OFF_GRID_END', `Note ${i} does not end on the requested grid.`, [i]);
  });
  if (outside)
    warnings.push(`${outside} note(s) outside the comfortable range (${span(ranges.comfortable)}): keep them for the peaks only.`);

  const sorted = notes.map((n, i) => ({ n, i })).sort((a, b) => a.n.beat - b.n.beat);
  let phraseStart = sorted[0]?.n.beat ?? 0;
  for (let k = 1; k < sorted.length; k++) {
    const prev = sorted[k - 1],
      cur = sorted[k];
    if (!prev || !cur) continue;
    const prevEnd = prev.n.beat + prev.n.length;
    if (cur.n.beat < prevEnd - EPS)
      add('TWO_NOTES', `${noteName(prev.n.pitch)} and ${noteName(cur.n.pitch)} sound at once: one voice sings one note at a time.`, [
        prev.i,
        cur.i,
      ]);
    const leap = Math.abs(cur.n.pitch - prev.n.pitch);
    if (leap > MAX_LEAP)
      add(
        'LEAP',
        `Leap of ${leap} semitones (${noteName(prev.n.pitch)} → ${noteName(cur.n.pitch)}): over an octave is not singable in time.`,
        [prev.i, cur.i],
      );
    if (cur.n.beat - prevEnd >= BREATH - EPS) phraseStart = cur.n.beat;
    else if (cur.n.beat + cur.n.length - phraseStart > MAX_PHRASE_BEATS + EPS) {
      warnings.push(
        `No breath from beat ${phraseStart} to ${cur.n.beat + cur.n.length}: leave at least a sixteenth of silence every two bars.`,
      );
      phraseStart = cur.n.beat + cur.n.length;
    }
  }

  if (part !== 'lead' && lead.length) {
    let clashes = 0,
      unisons = 0;
    for (const n of notes)
      for (const l of lead) {
        if (l.beat >= n.beat + n.length - EPS || n.beat >= l.beat + l.length - EPS) continue;
        const interval = Math.abs(n.pitch - l.pitch);
        if (interval === 0) unisons++;
        else if ([1, 11].includes(interval % 12)) clashes++;
      }
    if (clashes) warnings.push(`${clashes} semitone/major-seventh clash(es) against the lead.`);
    if (unisons && part === 'harmony') warnings.push(`${unisons} note(s) on the same pitch as the lead: a harmony sings another note.`);
  }
  warnings.push('MIDI validation only: no singer or sound was checked.');
  const pitches = notes.map((n) => n.pitch);
  return {
    valid: issues.length === 0,
    part,
    voice: ranges.name,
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
