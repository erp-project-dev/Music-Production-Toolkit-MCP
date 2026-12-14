import type { CompositionCriteria } from '@mpm/core/contracts/composition.contract.ts';

import type { GuitarPart } from '../types/guitar.interface.ts';

/** Concrete 4/4 starting points per part and section. Beats: 1 2 3 4, "&" = the eighth after. */
export const GUITAR_COMPOSITION: Readonly<Record<GuitarPart, CompositionCriteria>> = {
  rhythm: {
    instrument: 'rhythm guitar',
    role: 'Drives the harmony and the energy with the drums and bass: chords and riffs.',
    meter: '4/4',
    principles: [
      'Every chord must be playable: one note per string, fretted notes within about four frets.',
      'Power chords (root + fifth, + octave) on the two or three lowest strings for drive; open or barre chords for ringing parts.',
      'Lock the rhythm with the kick and the bass: chord changes on beat 1, accents where the kick plays.',
      'Lengths: up to the next strum for ringing chords, short (an eighth or less) for palm-muted chugs.',
      'Repeat the section figure every bar; vary only the last bar of a phrase.',
      'Leave the vocal register (above the B string, 5th fret) mostly free in verses.',
    ],
    sections: {
      intro: 'The chorus riff or chords, or a clean arpeggio of the verse chords in eighths.',
      verse: 'Short power chords in eighths on the low strings (palm-muted feel), or chords on beat 1 held for the bar.',
      'pre-chorus': 'Chords in quarter notes, rising; the last bar builds into the chorus.',
      chorus: 'Open power chords or full chords in eighths, ringing; accents on 1 and the kick hits.',
      bridge: 'A new texture: held chords (whole notes) or a single-note figure.',
      solo: 'The chorus chords, steady, leaving room for the lead.',
      outro: 'The chorus figure; the last bar is one chord on beat 1, held.',
    },
    avoid: [
      'Chords no hand can reach, or two notes on one string.',
      'More notes at once than strings.',
      'Busy strumming under the vocal.',
      'Changing the figure inside a section.',
    ],
  },
  lead: {
    instrument: 'lead guitar',
    role: 'Riffs, hooks and solos: the melody when the singer is silent.',
    meter: '4/4',
    principles: [
      'One note at a time (double stops only when asked), in one position of the neck at a time.',
      'Phrases of 1–2 bars with rests between them; repeat and vary a motif.',
      'Chord tones on strong beats, scale steps between; target the next chord at its change.',
      'Build a solo: low and sparse first, higher and denser at the end, the peak in its last bars.',
      'Plain notes only: no bends, slides or vibrato (they are played or added by the user).',
    ],
    sections: {
      intro: 'The main riff or hook, repeated twice.',
      verse: 'Silent, or short answers in the vocal rests.',
      'pre-chorus': 'Silent, or a rising line on the last bar.',
      chorus: 'The hook doubled with the vocal melody an octave below, or silent.',
      bridge: 'A new melodic idea, long notes.',
      solo: 'The solo: 8 bars building to the peak, ending on the root of the next section.',
      outro: 'The main riff, last note held.',
    },
    avoid: ['Playing over the vocal.', 'Notes above the 22nd fret.', 'Endless runs with no phrasing.'],
  },
};
