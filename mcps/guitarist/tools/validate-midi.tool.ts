import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';
import { gridField } from '@mpm/core/midi/midi.schema.ts';

import { validateGuitar } from '../utils/validate.util.ts';

import { notesField, partField, tuningField } from './guitar.schema.ts';

export const validateMidiTool = () =>
  defineTool({
    name: 'guitar_validate_midi',
    title: 'Guitarist: validate a guitar part',
    description:
      'Check a guitar part before writing, in the tuning the user plays: every note on the fretboard, on the grid, every chord playable one note per string with a reachable stretch. Returns the fingering (tab) of each chord. Changes nothing.',
    input: { part: partField, tuning: tuningField, notes: notesField, grid: gridField },
    mutates: false,
    run: async ({ part, tuning, notes, grid }) => validateGuitar(notes, grid, part, tuning),
  });
