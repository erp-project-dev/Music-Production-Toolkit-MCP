import type { CompositionCriteria } from '@mpm/core/contracts/composition.contract.ts';

/** Concrete 4/4 starting patterns that keep each section's intention. Beats: 1 2 3 4, "&" = the eighth after. */
export const BASS_COMPOSITION: CompositionCriteria = {
  instrument: 'bass',
  role: 'Joins the harmony to the rhythm: the root of each chord, locked with the kick.',
  meter: '4/4',
  principles: [
    'Beat 1 of every chord = its root.',
    'Play where the kick plays: copy the kick rhythm of the drum part, then fill only if the section says so.',
    'One note at a time, roots in the lowest octave of the plugin range (EZbass: E1–E2, MIDI 40–52), never chords.',
    'Passing notes (fifth, octave, a step toward the next root) only on the last beat before a chord change.',
    'Note lengths: up to the next note, leaving a short gap (about a sixteenth) for clarity.',
    'Repeat the bar figure through the section; change only on the last bar of a phrase.',
  ],
  sections: {
    intro: 'Roots in half notes on 1 and 3, or wait for the drums and enter at the verse.',
    verse: 'Root on 1 and 3 with the kick; a short note on 3& if the kick has it.',
    'pre-chorus': 'Roots in steady eighths; last bar: walk up step by step to the chorus root.',
    chorus: 'Roots in steady eighths, all eight eighths of the bar, following the chord changes.',
    bridge: 'Root held as whole notes (one per bar) under the new harmony.',
    solo: 'The chorus figure, steady, no passing notes.',
    outro: 'The chorus figure; the last bar is one root on beat 1, held.',
  },
  avoid: [
    'Notes where the kick is silent in verses.',
    'Busy fills under the vocal or a solo.',
    'Notes below E1 in fast eighths.',
    'Two notes at once.',
  ],
};
