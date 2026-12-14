import { z } from 'zod';

import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';
import { readMidi } from '@mpm/core/midi/midi-file.util.ts';

import { mapField } from '../schemas/drums.schema.ts';
import { kitMap, piecesOf } from '../utils/kit-map.util.ts';

export const readMidiTool = () =>
  defineTool({
    name: 'drums_read_midi',
    title: 'Drummer: read MIDI notes and timing',
    description:
      'Read a .mid file: sha256, PPQ, explicit track indices, channels (1–16), absolute MIDI pitches and {pitch,beat,length,velocity}. beat/length use quarter-note beats from song beat 0. With map, each note also names its piece in that map (only if the user said which plugin the file is for). The returned hash is required before an edit. No listening or plugin detection is claimed.',
    input: { path: z.string().min(1), map: mapField.optional() },
    mutates: false,
    async run({ path, map }) {
      const { midi: _midi, ...result } = readMidi(path);
      if (!map) return { ...result, soundChecked: false };
      const pieces = piecesOf(kitMap(map));
      return {
        ...result,
        map,
        tracks: result.tracks.map((t) => ({ ...t, notes: t.notes.map((n) => ({ ...n, piece: pieces.get(n.pitch) ?? null })) })),
        soundChecked: false,
      };
    },
  });
