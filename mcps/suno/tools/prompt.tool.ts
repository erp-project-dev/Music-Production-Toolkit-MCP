import { z } from 'zod';

import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';

import { MODEL_IDS } from '../data/models.data.ts';
import { sunoPrompt } from '../utils/prompt.util.ts';

export const promptTool = () =>
  defineTool({
    name: 'suno_prompt',
    title: 'Suno: build the prompt to copy',
    description:
      "Build a Suno prompt: title, style (English), styles to exclude and the lyrics with Suno's section tags. Takes the lyrics as a [Label] block in any language (Verse I → [Verse 1], coro → [Chorus]) and, if given, the song structure in order, so the instrumental parts ([Intro], [Guitar Solo: cue]) land between the lyric sections. Checks the limits of the chosen model; ok false lists what to cut. Show each field to the user in its own code block, ready to copy. Calls no service, writes nothing.",
    input: {
      model: z.enum(MODEL_IDS).describe('The Suno model the user generates with; never assumed: ask.'),
      title: z.string().min(1).max(200),
      style: z.string().min(1).max(5000).describe('Style of music in English: genre, mood, vocals, instruments, tempo, key.'),
      exclude: z.string().max(5000).optional().describe('Styles to keep out, only if the user said any.'),
      lyrics: z.string().max(20000).optional().describe('The lyrics as a block: [Label] lines and the lines of each section.'),
      structure: z
        .array(z.object({ name: z.string().min(1).max(60), cue: z.string().max(200).optional() }))
        .max(100)
        .optional()
        .describe('All the sections of the song in order, sung or not (intro, solo…), each with an optional cue in English.'),
      instrumental: z.boolean().describe('True only for a song without vocals.'),
    },
    mutates: false,
    run: async (input) => sunoPrompt(input),
  });
