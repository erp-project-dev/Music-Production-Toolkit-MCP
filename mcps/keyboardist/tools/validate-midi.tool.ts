import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';
import { gridField } from '@mpm/core/midi/midi.schema.ts';

import { PIANO } from '../data/layout.data.ts';
import { notesField } from '../schemas/keys.schema.ts';
import { validateKeys } from '../utils/validate.util.ts';

export const validateMidiTool = () =>
  defineTool({
    name: 'keys_validate_midi',
    title: 'Keyboardist: validate keys MIDI',
    description:
      'Check composed keys notes before writing: 88-key range, starts on the grid, the same key struck while still held, more notes than two hands. Changes nothing.',
    input: { notes: notesField, grid: gridField },
    mutates: false,
    run: async ({ notes, grid }) => validateKeys(notes, grid, PIANO),
  });
