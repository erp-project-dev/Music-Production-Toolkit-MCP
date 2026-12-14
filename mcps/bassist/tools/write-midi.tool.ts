import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';
import { gridField, midiFileFields } from '@mpm/core/midi/midi.schema.ts';
import { writeMidiFile } from '@mpm/core/midi/midi-write.util.ts';

import { layoutFor } from '../data/layout.data.ts';
import { validateBass } from '../utils/validate.util.ts';

import { notesField, rangeField } from './bass.schema.ts';

export const writeMidiTool = () =>
  defineTool({
    name: 'bass_write_midi',
    title: 'Bassist: create or edit a MIDI file',
    description:
      'Compose following the criteria from bass_map, in the range of the bass plugin the user chose. Create a new .mid with plain bass notes (no key switches), or replace an explicit beat range of one track/channel into a DIFFERENT new file (the source hash from bass_read_midi is required, and a backup is written first). Validates first and writes nothing if anything fails; never overwrites. dryRun returns the plan without writing.',
    input: { ...midiFileFields, range: rangeField, notes: notesField, grid: gridField },
    mutates: true,
    run: async (input) => writeMidiFile('bassist', input, (notes) => validateBass(notes, input.grid, layoutFor(input.range))),
  });
