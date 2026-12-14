import { z } from 'zod';

import { beatField } from '@mpm/core/midi/midi.schema.ts';

import { MAP_IDS } from '../data/maps.data.ts';
import { PIECES } from '../types/kit.interface.ts';

export const noteField = z.object({
  piece: z.enum(PIECES).describe('The piece and articulation (drums_map lists them); the chosen map gives its pitch.'),
  beat: beatField,
  length: z.number().positive().max(1_000_000),
  velocity: z.number().int().min(1).max(127),
  role: z
    .enum(['main', 'fill', 'ghost'])
    .optional()
    .describe('Mark ghost notes and fill notes explicitly; do not infer sidestick from low velocity.'),
  fillId: z.string().min(1).optional().describe('Same identifier for notes in one fill; needed for fill peak checks.'),
});
export const notesField = z.array(noteField).max(100_000);
export const mapField = z
  .enum(MAP_IDS)
  .describe(
    'The drum plugin map the user chose: ask "which drum plugin is it for?". gm = General MIDI, for any other plugin (basic pieces). Never assumed.',
  );
export const policyField = z
  .enum(['strong-backbeat', 'preserve'])
  .describe(
    'preserve (default): no velocity rules. strong-backbeat, only when the user asks for it: main kick/snare 127, snare fills 115–127 with one 127 peak per fill. Neither changes timing.',
  );
