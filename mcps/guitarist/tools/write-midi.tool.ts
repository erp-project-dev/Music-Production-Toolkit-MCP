import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';
import { gridField, midiFileFields } from '@mpm/core/midi/midi.schema.ts';
import { writeMidiFile } from '@mpm/core/midi/midi-write.util.ts';

import { validateGuitar } from '../utils/validate.util.ts';

import { notesField, partField, tuningField } from './guitar.schema.ts';

export const writeMidiTool = () =>
  defineTool({
    name: 'guitar_write_midi',
    title: 'Guitarist: create or edit a MIDI file',
    description:
      'Compose following the criteria from guitar_map, in the tuning the user plays. Create a new .mid with one guitar part, or replace an explicit beat range of one track/channel into a DIFFERENT new file (the source hash from guitar_read_midi is required, and a backup is written first). Validates first (fretboard, one note per string, stretch) and writes nothing if anything fails; never overwrites. dryRun returns the plan without writing.',
    input: { ...midiFileFields, part: partField, tuning: tuningField, notes: notesField, grid: gridField },
    mutates: true,
    run: async (input) => writeMidiFile('guitarist', input, (notes) => validateGuitar(notes, input.grid, input.part, input.tuning)),
  });
