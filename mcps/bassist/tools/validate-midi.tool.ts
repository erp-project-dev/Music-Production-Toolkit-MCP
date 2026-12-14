import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';
import { gridField } from '@mpm/core/midi/midi.schema.ts';

import { layoutFor } from '../data/layout.data.ts';
import { validateBass } from '../utils/validate.util.ts';

import { notesField, rangeField } from './bass.schema.ts';

export const validateMidiTool = () =>
  defineTool({
    name: 'bass_validate_midi',
    title: 'Bassist: validate a bass line',
    description:
      'Check a bass line before writing, for the bass plugin the user chose: plain notes in its range, exact grid, a note repeated while held; overlaps are warned (legato). Changes nothing.',
    input: { range: rangeField, notes: notesField, grid: gridField },
    mutates: false,
    run: async ({ range, notes, grid }) => validateBass(notes, grid, layoutFor(range)),
  });
