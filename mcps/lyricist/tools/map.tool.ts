import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';

import { LYRICS_COMPOSITION, LYRICS_QUESTIONS, SECTION_LABELS } from '../data/composition.data.ts';

export const mapTool = () =>
  defineTool({
    name: 'lyrics_map',
    title: 'Lyricist: how to write lyrics and their format',
    description:
      'Call it before writing lyrics, in any language: what to ask the user first (language, structure, theme), the criteria per section, the section labels and the format of the block. Read-only.',
    input: {},
    mutates: false,
    run: async () => ({
      askFirst: LYRICS_QUESTIONS,
      composition: LYRICS_COMPOSITION,
      labels: SECTION_LABELS,
      format:
        'Each section as [Label] on its own line, its lines below, a blank line between sections. lyrics_format returns it ready to copy.',
      howToUse: [
        'By default: write the lyrics and return them with lyrics_format; show the block to the user as it comes, so it is easy to copy.',
        'Only when the user names a melody: split each line into its sung syllables and check it with lyrics_fit, then rewrite the lines that do not fit.',
      ],
    }),
  });
