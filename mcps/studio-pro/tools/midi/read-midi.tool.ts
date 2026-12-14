import { z } from 'zod';

import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';

import { FenderMidiClient } from '../../client/midi.client.ts';
import type { Bridge } from '../../types/bridge.interface.ts';
export const readMidiTool = (bridge: Bridge) =>
  defineTool({
    name: 'fender_read_midi',
    title: 'Fender Studio: read live MIDI parts and notes',
    description:
      'Read the exact instrument track in the open song: complete MIDI parts/notes, part numbers, absolute quarter-note beats, velocities, mute states, output-port label and revision for guarded edits. Includes empty parts and collapsed-folder tracks. Requires stopped playback/recording. Does not infer plugin libraries from labels. Example: read MIDI on drums.',
    input: { track: z.string().min(1).describe('Exact MIDI track name, never current selection by default.') },
    mutates: false,
    run: ({ track }) => new FenderMidiClient(bridge).read(track),
  });
