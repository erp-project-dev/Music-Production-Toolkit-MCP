import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';
import { gridField } from '@mpm/core/midi/midi.schema.ts';

import { validateVocal } from '../utils/validate.util.ts';

import { leadField, notesField, partField, voiceField } from './vocal.schema.ts';

export const validateMidiTool = () =>
  defineTool({
    name: 'vocal_validate_midi',
    title: 'Vocalist: validate a vocal line',
    description:
      'Check a vocal line before writing: inside the chosen voice, on the grid, one note at a time, leaps up to an octave; warns about the edges of the range, phrases with no breath and (with the lead) clashes. Changes nothing.',
    input: { part: partField, voice: voiceField, notes: notesField, grid: gridField, lead: leadField },
    mutates: false,
    run: async ({ part, voice, notes, grid, lead }) => validateVocal(notes, grid, part, voice, lead),
  });
