import type { CompositionCriteria } from '@mpm/core/contracts/composition.contract.ts';

/** Concrete 4/4 starting patterns that keep each section's intention. Beats: 1 2 3 4, "&" = the eighth after. */
export const KEYS_COMPOSITION: CompositionCriteria = {
  instrument: 'keys',
  role: 'Fills the harmony between the bass and the melody.',
  meter: '4/4',
  principles: [
    'Left hand: the root (or root + octave) between C1 and C2 (MIDI 36–48); right hand: a 3- or 4-note chord between C3 and C4 (MIDI 60–72).',
    'Voice-leading: the next chord keeps common notes and moves the others to the nearest note.',
    'With a bass part, the left hand plays only on beat 1 of each chord, or not at all.',
    'Chords last until the next chord, minus a sixteenth (no pedal: length makes the legato).',
    'Repeat the section rhythm every bar; change only on the last bar of a phrase.',
  ],
  sections: {
    intro: 'Right-hand chord held for the whole bar, left hand root on 1.',
    verse: 'Right-hand chord on 1 held for the bar (or on 1 and 3 as half notes); left hand root on 1.',
    'pre-chorus': 'Right-hand chords in quarter notes (1 2 3 4); left hand root on 1 and 3.',
    chorus: 'Right-hand chords in eighths (all eight), one octave higher for the top note; left hand root on 1 and 3.',
    bridge: 'Whole-note chords, right hand only, a different inversion from the chorus.',
    solo: 'Short right-hand chords on 2 and 4 only, leaving space for the soloist.',
    outro: 'The chorus rhythm; the last bar is one chord on beat 1, held.',
  },
  avoid: [
    'Left-hand notes in the bass register when a bass plays the same beats.',
    'Chords with notes below C2.',
    'Jumping a whole chord more than a fifth between neighbors.',
    'Playing in the melody register (above C4) under a vocal.',
  ],
};
