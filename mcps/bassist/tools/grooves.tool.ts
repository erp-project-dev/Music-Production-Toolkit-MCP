import { z } from 'zod';

import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';

import { grooves } from '../utils/grooves.util.ts';

export const groovesTool = () =>
  defineTool({
    name: 'bass_grooves',
    title: 'Bassist: EZbass library grooves',
    description:
      'Only if EZbass is installed: search its MIDI library by words (style, feel, meter, section: e.g. "rock straight 4/4 verse"), then pass a returned relativePath to read one groove\'s notes and range (copy only its plain notes). A starting point to adapt to the song\'s chords, key, tempo and meter. Read-only.',
    input: {
      query: z.string().optional(),
      relativePath: z.string().min(1).optional().describe('Exact relativePath from a search result, to read that groove.'),
      offset: z.number().int().min(0).optional(),
      limit: z.number().int().min(1).max(25).optional(),
    },
    mutates: false,
    run: async (input) => grooves(input),
  });
