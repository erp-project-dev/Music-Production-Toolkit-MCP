import { z } from 'zod';

import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';
import { readMidi } from '@mpm/core/midi/midi-file.util.ts';

export const readMidiTool = () =>
  defineTool({
    name: 'bass_read_midi',
    title: 'Bassist: read a MIDI file',
    description:
      'Read a .mid file: sha256 (needed to edit it), PPQ, tracks, channels 1–16, tempo/meter and notes {pitch, beat, length, velocity} in quarter-note beats from song start.',
    input: { path: z.string().min(1) },
    mutates: false,
    async run({ path }) {
      const { midi: _midi, ...result } = readMidi(path);
      return { ...result, soundChecked: false };
    },
  });
