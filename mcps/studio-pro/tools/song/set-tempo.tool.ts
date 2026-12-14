import { z } from 'zod';

import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';

import type { Bridge } from '../../types/bridge.interface.ts';

import { tempoResult } from './song.schema.ts';

export const setTempoTool = (bridge: Bridge) =>
  defineTool({
    name: 'fender_set_tempo',
    title: 'Fender Studio: set BPM',
    description:
      'Set BPM in the tempo segment at the current playhead, not the whole tempo map. Requires an open song. The DAW checks its supported range and reads back the value before confirming. Example: set the tempo here to 120 BPM.',
    input: { bpm: z.number().positive().describe('Requested beats per minute; no default. Supports fractional BPM within the DAW range.') },
    mutates: true,
    run: ({ bpm }) => bridge.call('setTempo', { bpm }, tempoResult),
  });
