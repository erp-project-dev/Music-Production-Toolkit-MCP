import { z } from 'zod';

import { midiNoteField } from '@mpm/core/midi/midi.schema.ts';

import { GUITAR_PARTS, TUNING_IDS } from '../types/guitar.interface.ts';

const pitch = z.number().int().min(0).max(127);

export const notesField = z
  .array(midiNoteField)
  .max(100_000)
  .describe(
    'Guitar notes at their sounding pitch (C3 = 60; standard low E = 40), beats from song start. A chord = notes starting together.',
  );

export const partField = z.enum(GUITAR_PARTS).describe('rhythm (chords and riffs) or lead (riffs, hooks, solos: one note at a time).');

export const tuningField = z
  .union([z.enum(TUNING_IDS), z.object({ strings: z.array(pitch).min(4).max(8) })])
  .describe(
    'The tuning the user plays, as they said: a known one, or the open strings as MIDI pitches (lowest first). Never assumed: ask.',
  );
