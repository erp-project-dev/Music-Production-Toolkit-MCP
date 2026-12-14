import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';

import { lyricsBlock } from '../utils/lyrics.util.ts';

import { sectionsField } from './lyrics.schema.ts';

export const formatTool = () =>
  defineTool({
    name: 'lyrics_format',
    title: 'Lyricist: the lyrics as a block to copy',
    description:
      'Return the lyrics in the set format, ready to copy: [Verse I], [Pre-Chorus], [Chorus]… each with its lines, a blank line between sections. Any language. Show the block to the user exactly as returned, in a code block. Warns when a repeated section (the chorus) changes. Writes nothing.',
    input: { sections: sectionsField },
    mutates: false,
    run: async ({ sections }) => lyricsBlock(sections),
  });
