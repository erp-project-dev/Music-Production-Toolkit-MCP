import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';

import { BASS_COMPOSITION } from '../data/composition.data.ts';
import { EZBASS, noteName, SOURCE } from '../data/layout.data.ts';

export const mapTool = () =>
  defineTool({
    name: 'bass_map',
    title: 'Bassist: how to compose bass and the plugin ranges',
    description:
      'Call it before composing bass: the bass composition criteria (role, principles, per section, what to avoid), the note naming, and the bass plugin ranges: EZbass, or the range of another plugin (ask the user which plugin the MIDI is for). Plain notes only (no key switches: no slap, slides or mutes). Read-only; it does not detect the loaded bass.',
    input: {},
    mutates: false,
    run: async () => {
      const { playable, usualLow } = EZBASS;
      return {
        askFirst:
          'Which bass plugin is the MIDI for? EZbass: range "ezbass". Another plugin: ask its lowest and highest note (plugins differ by an octave) and pass them as range.',
        composition: BASS_COMPOSITION,
        naming: 'C3 = MIDI 60 (Toontrack and Studio Pro naming). C1 = 36.',
        ezbass: {
          playable: { from: `${noteName(playable.low)} (${playable.low})`, to: `${noteName(playable.high)} (${playable.high})` },
          usualLowest: `${noteName(usualLow)} (${usualLow}): notes below depend on the loaded bass and tuning`,
          source: SOURCE,
        },
        howToUse: [
          "Roots sit in the lowest octave of the chosen range (EZbass: E1–E2, MIDI 40–52); with another plugin's range, the same notes may be an octave lower.",
          'One note at a time: overlapping notes play as one legato line.',
          'Basic playing only: no key switches (slap, harmonics, slides, mutes).',
        ],
        soundChecked: false,
      };
    },
  });
