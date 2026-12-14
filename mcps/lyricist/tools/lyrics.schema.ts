import { z } from 'zod';

import { midiNoteField } from '@mpm/core/midi/midi.schema.ts';

export const sectionsField = z
  .array(
    z.object({
      label: z.string().min(1).max(60).describe('As it appears in the block: Verse I, Pre-Chorus, Chorus…'),
      lines: z.array(z.string().max(300)).min(1).max(64),
    }),
  )
  .min(1)
  .max(100)
  .describe('The lyrics in song order, one entry per section as it is sung (a repeated chorus appears each time).');

export const fitSectionsField = z
  .array(
    z.object({
      label: z.string().min(1).max(60),
      lines: z
        .array(z.string().min(1).max(300))
        .min(1)
        .max(64)
        .describe(
          'Each line split into the syllables as sung, with "-" inside a word ("som-bras del a-yer"); "_" holds the previous syllable over one more note.',
        ),
    }),
  )
  .min(1)
  .max(100)
  .describe('The sections that are sung, in song order; each line goes to the next phrase of the melody.');

export const melodyField = z
  .union([
    z.object({ notes: z.array(midiNoteField).min(1).max(100_000).describe('The melody, one note at a time, however it was obtained') }),
    z.object({
      path: z.string().min(1).describe('A .mid file with the melody'),
      trackIndex: z.number().int().min(0).describe('Track of the melody in that file'),
    }),
  ])
  .describe('The melody to fit: its notes, or a MIDI file and the track. Only when the user named one.');
