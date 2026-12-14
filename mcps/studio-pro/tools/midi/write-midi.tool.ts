import { z } from 'zod';

import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';
import { midiNoteField } from '@mpm/core/midi/midi.schema.ts';

import { FenderMidiClient } from '../../client/midi.client.ts';
import type { Bridge } from '../../types/bridge.interface.ts';
import { applyLiveEdit } from '../../utils/live-edit.util.ts';

export const writeMidiTool = (bridge: Bridge) =>
  defineTool({
    name: 'fender_write_midi',
    title: 'Fender Studio: create or edit MIDI on a live track',
    description:
      'Write notes to an existing instrument track in the open song. First fender_read_midi and pass its revision; no default track, part or range. Send notes already composed and validated (e.g. by a plugin MCP) in ONE call: create-part for a new part, replace-part to replace one part; add-notes/replace-range for small edits. Beats are absolute quarter notes from song beat 0. Where: the bar the user names; else songStart from read_midi; if songStart is null, ask. dryRun shows the result without writing. One undo step, rolled back if the read-back fails. Never changes plugins, routing or mix. Example: write this drum part on drums from bar 2.',
    input: {
      track: z.string().min(1).describe('Exact existing instrument track in the open song. Create the track separately if missing.'),
      expectedRevision: z
        .string()
        .regex(/^[0-9a-f]{64}$/)
        .describe('Revision from fender_read_midi; read again after every completed edit.'),
      operation: z
        .enum(['create-part', 'replace-part', 'add-notes', 'replace-range'])
        .describe('create-part writes ONE part over the whole range (e.g. the whole song); it takes the track name.'),
      part: z.number().int().positive().optional().describe('Required for edits: 1-based part number from fender_read_midi.'),
      startBeat: z.number().min(0).max(10_000_000),
      endBeat: z.number().positive().max(10_000_000),
      notes: z
        .array(midiNoteField)
        .max(100_000)
        .describe('The entire part as one array. replace-part replaces all notes in the part; [] clears it.'),
      dryRun: z.boolean().optional(),
    },
    mutates: true,
    run: (input) => applyLiveEdit(new FenderMidiClient(bridge), input),
  });
