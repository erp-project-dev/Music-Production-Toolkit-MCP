import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';

import { SUNO_MODELS } from '../data/models.data.ts';
import { SECTION_TAGS, STYLE_GUIDE, SUNO_QUESTIONS } from '../data/tags.data.ts';

export const mapTool = () =>
  defineTool({
    name: 'suno_map',
    title: 'Suno: the prompt format, tags and limits',
    description:
      'Call it before preparing a Suno prompt: what to ask first (the Suno model, style, title), how to write the style (English), the section tags Suno reads and the character limits per model. Read-only.',
    input: {},
    mutates: false,
    run: async () => ({
      askFirst: SUNO_QUESTIONS,
      fields: {
        title: 'The song title.',
        style: 'Style of music, in English.',
        exclude: 'Styles to keep out (models that have the field).',
        lyrics: 'The lyrics with a [Tag] line per section; instrumental parts as a tag alone.',
      },
      styleGuide: STYLE_GUIDE,
      tags: SECTION_TAGS,
      limits: SUNO_MODELS,
      limitsSource: 'Not published by Suno; taken from the API references of services that wrap it. They may change.',
    }),
  });
