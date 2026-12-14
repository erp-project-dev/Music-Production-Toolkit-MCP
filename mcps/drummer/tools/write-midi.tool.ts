import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';
import { gridField, midiFileFields } from '@mpm/core/midi/midi.schema.ts';
import { writeMidiFile } from '@mpm/core/midi/midi-write.util.ts';

import { mapField, notesField, policyField } from '../schemas/drums.schema.ts';
import { drumMap, kitMap } from '../utils/kit-map.util.ts';
import { checkPart } from '../utils/part.util.ts';
import { validateDrums } from '../utils/validate.util.ts';

export const writeMidiTool = () =>
  defineTool({
    name: 'drums_write_midi',
    title: 'Drummer: create or edit a MIDI file for a plugin map',
    description:
      'Compose following the criteria from drums_map, with pieces, for the map the user chose. Create a new .mid, or replace an explicit beat range of one track/channel into a DIFFERENT new file (the source hash from drums_read_midi is required, and a backup is written first). Maps and validates first and writes nothing if anything fails; never overwrites. Hi-hat openness is a piece, not velocity. dryRun returns the plan without writing.',
    input: { ...midiFileFields, map: mapField, notes: notesField, grid: gridField, velocityPolicy: policyField.optional() },
    mutates: true,
    async run(input) {
      const part = checkPart(input.notes, input.map, input.grid, input.velocityPolicy ?? 'preserve');
      if (!part.valid) return { ok: false, written: false, map: part.map, validation: part.validation };
      const map = kitMap(input.map);
      // The edited file's whole channel is checked too (its other notes are pitches already).
      const result = writeMidiFile('drummer', { ...input, notes: part.notes }, (notes, complete) =>
        complete ? validateDrums(notes, drumMap(map), input.grid, 'preserve', map.name) : part.validation,
      );
      return { ...result, map: part.map, substitutions: part.substitutions };
    },
  });
