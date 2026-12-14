import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';
import { noteName } from '@mpm/core/midi/note-name.util.ts';

import { KEYS_COMPOSITION } from '../data/composition.data.ts';
import { PIANO } from '../data/layout.data.ts';
import { DEFAULT_HUMANIZE } from '../utils/humanize.util.ts';
import { MAX_AT_ONCE } from '../utils/validate.util.ts';

export const mapTool = () =>
  defineTool({
    name: 'keys_map',
    title: 'Keyboardist: how to compose keys, its range and feel',
    description:
      'Call it before composing keys: the keys composition criteria (role, principles, per section, what to avoid), the 88-key range, the note naming, and the default humanized feel. Read-only; it does not detect the loaded instrument.',
    input: {},
    mutates: false,
    run: async () => ({
      composition: KEYS_COMPOSITION,
      naming: 'C3 = MIDI 60 (Toontrack and Studio Pro naming).',
      range: { from: `${noteName(PIANO.range.low)} (${PIANO.range.low})`, to: `${noteName(PIANO.range.high)} (${PIANO.range.high})` },
      feel: {
        default: 'humanized',
        humanize: DEFAULT_HUMANIZE,
        how: 'Compose on the grid; the write tools add the human feel. Use feel "quantized" only when the user asks for it 100% quantized.',
      },
      writing: [
        `More than ${MAX_AT_ONCE} notes at once is more than two hands can play.`,
        'Basic playing: plain notes, no pedal. Hold notes with their length for legato and ringing chords.',
        'Some keys plugins (synths, organs) have a narrower range: ask the user if the part goes near the edges.',
      ],
      soundChecked: false,
    }),
  });
