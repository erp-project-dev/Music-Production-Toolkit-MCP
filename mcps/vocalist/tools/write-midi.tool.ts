import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';
import { gridField, midiFileFields } from '@mpm/core/midi/midi.schema.ts';
import { writeMidiFile } from '@mpm/core/midi/midi-write.util.ts';

import { validateVocal } from '../utils/validate.util.ts';

import { leadField, notesField, partField, voiceField } from './vocal.schema.ts';

export const writeMidiTool = () =>
  defineTool({
    name: 'vocal_write_midi',
    title: 'Vocalist: create or edit a MIDI file',
    description:
      'Compose following the criteria from vocal_map, for the voice the user said. Create a new .mid with one vocal line (one part per file), or replace an explicit beat range of one track/channel into a DIFFERENT new file (the source hash is required, and a backup is written first). Validates first and writes nothing if anything fails; never overwrites. dryRun returns the plan without writing.',
    input: { ...midiFileFields, part: partField, voice: voiceField, notes: notesField, grid: gridField, lead: leadField },
    mutates: true,
    run: async (input) =>
      writeMidiFile('vocalist', input, (notes) => validateVocal(notes, input.grid, input.part, input.voice, input.lead)),
  });
