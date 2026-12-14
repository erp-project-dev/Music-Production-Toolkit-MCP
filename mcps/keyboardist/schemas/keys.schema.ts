import { z } from 'zod';

import { midiNoteField } from '@mpm/core/midi/midi.schema.ts';

export const notesField = z
  .array(midiNoteField)
  .max(100_000)
  .describe(
    'Keys notes as composed, ON the grid: absolute MIDI pitch (C3 = 60, inside the engine range), beats from song start. Humanizing comes after.',
  );

export const feelFields = {
  feel: z
    .enum(['humanized', 'quantized'])
    .optional()
    .describe(
      'humanized (default): small timing and velocity variation, like a player. quantized: exactly on the grid, only when the user asks for 100% quantized.',
    ),
  humanize: z
    .object({
      timing: z.number().min(0).max(0.1).describe('Largest start shift in beats (default 0.02 ≈ 10 ms at 120 BPM).'),
      velocity: z.number().int().min(0).max(40).describe('Largest velocity change up or down (default 8).'),
      seed: z
        .number()
        .int()
        .min(0)
        .max(2 ** 31)
        .describe('Same seed, same result (default 1).'),
    })
    .partial()
    .optional()
    .describe('Only to change the default humanizing amount, when the user asks for more or less.'),
};
