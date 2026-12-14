import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';
import { noteName } from '@mpm/core/midi/note-name.util.ts';

import { VOCAL_COMPOSITION } from '../data/composition.data.ts';
import { VOCAL_QUESTIONS, VOICES } from '../data/voices.data.ts';
import { BREATH, MAX_LEAP, MAX_PHRASE_BEATS } from '../utils/validate.util.ts';

const range = (r: { low: number; high: number }) => `${noteName(r.low)}–${noteName(r.high)} (${r.low}–${r.high})`;

export const mapTool = () =>
  defineTool({
    name: 'vocal_map',
    title: 'Vocalist: how to compose vocal lines, voices and questions',
    description:
      'Call it before composing a vocal line: what to ask the user first (who sings it, key, chords), the voice types with their comfortable range and extremes, and the criteria for lead, harmony and backing (per section, what to avoid). Read-only.',
    input: {},
    mutates: false,
    run: async () => ({
      askFirst: VOCAL_QUESTIONS,
      naming: 'C3 = MIDI 60 (the same naming as the DAW). Middle C is C3.',
      voices: Object.values(VOICES).map((v) => ({
        type: v.type,
        description: v.description,
        comfortable: range(v.comfortable),
        extremes: range(v.extremes),
      })),
      composition: VOCAL_COMPOSITION,
      howToUse: [
        'Compose the lead first and get the user to approve it; harmony and backing are built on the approved lead.',
        'Each part is its own line and its own file: one note at a time.',
        `Checked: the voice's range, the grid, leaps up to ${MAX_LEAP} semitones, a rest of ${BREATH} beat at least every ${MAX_PHRASE_BEATS} beats.`,
      ],
      soundChecked: false,
    }),
  });
