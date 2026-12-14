// One requested track, described by parts (the name is derived from them).
// Shared by the tool input and by the example layout file.
import { z } from 'zod';

import { wordField } from '../../utils/naming.util.ts';
import { panField } from '../fields.schema.ts';

export const trackField = z.object({
  instrument: wordField.describe('What it is: guitar, bass, drums, synth, vocal, keys…'),
  role: wordField.optional().describe('What it does: riff, lead, pad, backing, ambient… Omit only for a lone track (drums, bass).'),
  side: z.enum(['left', 'right']).optional().describe('Only if the user said left/right (also pans it hard).'),
  type: z
    .enum(['audio-mono', 'audio-stereo', 'instrument'])
    .describe('audio-mono, audio-stereo, or instrument (empty MIDI track). Ask if the user did not say.'),
  pan: panField.optional().describe('Only if the user gave it. Required for tracks that share instrument+role without a side.'),
});

export const TemplateSchema = z.object({
  description: z.string(),
  tracks: z.array(trackField).min(1),
});
export type Template = z.infer<typeof TemplateSchema>;
