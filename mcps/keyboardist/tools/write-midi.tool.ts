import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';
import { gridField, midiFileFields } from '@mpm/core/midi/midi.schema.ts';
import { writeMidiFile } from '@mpm/core/midi/midi-write.util.ts';

import { PIANO } from '../data/layout.data.ts';
import { feelFields, notesField } from '../schemas/keys.schema.ts';
import { perform } from '../utils/perform.util.ts';
import { validateKeys } from '../utils/validate.util.ts';

export const writeMidiTool = () =>
  defineTool({
    name: 'keys_write_midi',
    title: 'Keyboardist: create or edit a MIDI file',
    description:
      'Compose following the criteria from keys_map. Create a new .mid with keys notes, or replace an explicit beat range of one track/channel into a DIFFERENT new file (the source hash from keys_read_midi is required, and a backup is written first). Send the part composed on the grid: it is checked, then humanized by default (feel quantized only if the user asks for 100% quantized). Writes nothing if a check fails; never overwrites. dryRun returns the plan and the played notes without writing.',
    input: { ...midiFileFields, notes: notesField, grid: gridField, ...feelFields },
    mutates: true,
    async run(input) {
      const range = input.replaceRange;
      const p = perform(input.notes, input.grid, input, PIANO, { from: range?.startBeat ?? 0, to: range?.endBeat });
      if (!p.composed.valid) return { ok: false, written: false, validation: p.composed };
      const result = writeMidiFile('keyboardist', { ...input, notes: p.played }, (notes) => validateKeys(notes, null, PIANO));
      return { ...result, feel: p.feel, humanize: p.humanize };
    },
  });
