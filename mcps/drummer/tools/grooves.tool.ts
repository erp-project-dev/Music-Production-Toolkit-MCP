import { z } from 'zod';

import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';

import { referenceGrooves } from '../utils/grooves.util.ts';

export const groovesTool = () =>
  defineTool({
    name: 'drums_grooves',
    title: 'Drummer: reference grooves',
    description:
      "Search the user's own folder of MIDI grooves (MPM_GROOVES_DIR) by section, feel or name; pass a returned relativePath to read one pattern's notes. Use it as a starting point: adapt rhythm, accents and fills to the song, its tempo/meter and the pieces of drums_map, then write the whole part once. Read-only.",
    input: {
      section: z.enum(['intro', 'verse', 'pre-chorus', 'chorus', 'bridge', 'solo', 'outro', 'fills', 'builds']).optional(),
      feel: z.enum(['standard', 'half-time', 'double-time']).optional(),
      query: z.string().optional(),
      relativePath: z.string().min(1).optional().describe('Exact relativePath from a catalog result to read one source pattern.'),
      offset: z.number().int().min(0).optional(),
      limit: z.number().int().min(1).max(25).optional(),
    },
    mutates: false,
    run: async (input) => referenceGrooves(input),
  });
