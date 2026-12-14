import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';
import { gridField } from '@mpm/core/midi/midi.schema.ts';

import { mapField, notesField, policyField } from '../schemas/drums.schema.ts';
import { checkPart } from '../utils/part.util.ts';

export const validateMidiTool = () =>
  defineTool({
    name: 'drums_validate_midi',
    title: 'Drummer: validate a drum part for a plugin map',
    description:
      'Check a drum part composed with pieces against the chosen plugin map: every piece has a pitch there (or the closest one, reported), grid, overlaps, two hands and two feet, incompatible articulations of one piece. velocityPolicy strong-backbeat adds kick/snare/fill velocity rules, only when the user asks. Returns the notes with their pitches, ready for a DAW MCP. Changes nothing.',
    input: { map: mapField, notes: notesField, grid: gridField, velocityPolicy: policyField.optional() },
    mutates: false,
    run: async (input) => checkPart(input.notes, input.map, input.grid, input.velocityPolicy ?? 'preserve'),
  });
