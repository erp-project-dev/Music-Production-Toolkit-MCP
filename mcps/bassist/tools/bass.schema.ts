import { z } from 'zod';

import { midiNoteField } from '@mpm/core/midi/midi.schema.ts';

const pitch = z.number().int().min(0).max(127);

export const notesField = z
  .array(midiNoteField)
  .max(100_000)
  .describe('Plain bass notes in the chosen range, absolute MIDI pitch (C3 = 60), beats from song start. No key switches.');

export const rangeField = z
  .union([z.literal('ezbass'), z.object({ low: pitch, high: pitch })])
  .describe(
    'Which bass plugin the MIDI is for: "ezbass", or the playable range of another plugin as MIDI pitches (ask the user for its lowest and highest note: plugins differ by an octave). Never assumed.',
  );
