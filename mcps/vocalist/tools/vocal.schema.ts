import { z } from 'zod';

import { midiNoteField } from '@mpm/core/midi/midi.schema.ts';

import { VOCAL_PARTS, VOICE_TYPES } from '../types/vocal.interface.ts';

const pitch = z.number().int().min(0).max(127);

export const notesField = z
  .array(midiNoteField)
  .max(100_000)
  .describe('One vocal line, one note at a time: absolute MIDI pitch (C3 = 60), beats from song start.');

export const partField = z.enum(VOCAL_PARTS).describe('Which line: lead, harmony (parallel to the lead) or backing (pads, answers).');

export const voiceField = z
  .union([z.object({ type: z.enum(VOICE_TYPES) }), z.object({ custom: z.object({ low: pitch, high: pitch }) })])
  .describe(
    "Who sings it, as the user said: a voice type, or the singer's own comfortable range (MIDI pitches). Never assumed: ask the user.",
  );

export const leadField = z
  .array(midiNoteField)
  .max(100_000)
  .optional()
  .describe('For harmony or backing: the lead notes over the same range, to check clashes against them.');
