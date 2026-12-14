import { z } from 'zod';

import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';
import { gridField } from '@mpm/core/midi/midi.schema.ts';

import { PIANO } from '../data/layout.data.ts';
import { feelFields, notesField } from '../schemas/keys.schema.ts';
import { perform } from '../utils/perform.util.ts';

export const performTool = () =>
  defineTool({
    name: 'keys_perform',
    title: 'Keyboardist: check and play a part (notes ready for a DAW)',
    description:
      'Compose following the criteria from keys_map, then send the part composed on the grid: it is checked, then humanized by default (feel quantized only if the user asks for 100% quantized). Returns the played notes, ready to write on a live track with a DAW MCP over the same range. Writes nothing.',
    input: {
      notes: notesField,
      grid: gridField,
      startBeat: z
        .number()
        .min(0)
        .max(10_000_000)
        .describe('Start of the range the part will be written to; humanizing never moves a note before it.'),
      endBeat: z.number().positive().max(10_000_000).describe('End of that range; humanizing never moves a note past it.'),
      ...feelFields,
    },
    mutates: false,
    run: async (input) => {
      const p = perform(input.notes, input.grid, input, PIANO, { from: input.startBeat, to: input.endBeat });
      if (!p.composed.valid) return { ok: false, validation: p.composed };
      return { ok: true, validation: p.composed, notes: p.played, feel: p.feel, humanize: p.humanize };
    },
  });
