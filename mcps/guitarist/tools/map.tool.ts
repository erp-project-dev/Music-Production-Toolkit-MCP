import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';
import { noteName } from '@mpm/core/midi/note-name.util.ts';

import { GUITAR_COMPOSITION } from '../data/composition.data.ts';
import { COMFORT_SPAN, MAX_FRET, MAX_SPAN, TUNINGS, USUAL_FRETS } from '../data/tunings.data.ts';

export const mapTool = () =>
  defineTool({
    name: 'guitar_map',
    title: 'Guitarist: how to compose guitar, tunings and the fretboard',
    description:
      'Call it before composing guitar: what to ask first (tuning, rhythm or lead), the tunings with their open strings, the fretboard limits, and the criteria for rhythm and lead (per section, what to avoid). Read-only.',
    input: {},
    mutates: false,
    run: async () => ({
      askFirst: [
        'Which tuning? (standard, drop D, E♭, D standard, drop C, 7-string…, or the open strings of their own).',
        'Rhythm or lead part? For rhythm doubled left and right, the same part is written twice only if the user asks.',
        'Does the guitar plugin play at sounding pitch (standard low E = MIDI 40)? If it plays an octave off, ask before writing.',
      ],
      naming: 'C3 = MIDI 60 (Toontrack and Studio Pro naming). Notes are sounding pitch: standard low E = 40 (E1).',
      tunings: Object.values(TUNINGS).map((t) => ({ id: t.id, name: t.name, openStrings: t.strings.map((p) => `${noteName(p)} (${p})`) })),
      fretboard: {
        frets: `0–${MAX_FRET} (above ${USUAL_FRETS} with a warning)`,
        hand: `fretted notes of one chord within ${COMFORT_SPAN + 1} frets; up to ${MAX_SPAN + 1} is a stretch`,
        chords: 'one note per string; each chord gets the fingering found (tab, lowest string first)',
      },
      composition: GUITAR_COMPOSITION,
      soundChecked: false,
    }),
  });
