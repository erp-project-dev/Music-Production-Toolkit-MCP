import type { CompositionCriteria } from '@mpm/core/contracts/composition.contract.ts';

import type { VocalPart } from '../types/vocal.interface.ts';

/** Concrete 4/4 starting points per part and section. Beats: 1 2 3 4, "&" = the eighth after. */
export const VOCAL_COMPOSITION: Readonly<Record<VocalPart, CompositionCriteria>> = {
  lead: {
    instrument: 'lead vocal',
    role: 'Carries the song: the melody and the words. Everything else leaves it room.',
    meter: '4/4',
    principles: [
      "Stay in the singer's comfortable range; touch the extremes only at the peak of the chorus.",
      'Mostly steps and small leaps (up to a fifth); after a big leap, move back by step the other way.',
      'Strong syllables on strong beats; chord tones on beats 1 and 3, passing notes between.',
      'Phrases of 1–2 bars with a breath (at least an eighth of silence) between them.',
      'Each section sits in its own register: verse low and narrow, chorus higher and wider.',
      'A short motif (the hook) repeated with small changes; the chorus hook is the highest, most repeated idea.',
      'One syllable per note unless the user asks for melisma.',
    ],
    sections: {
      intro: 'Usually silent; or the chorus hook, hummed, once.',
      verse: 'Low-middle of the range, narrow (about a fifth), speech rhythm in eighths, starting after beat 1 (on 1& or 2).',
      'pre-chorus': 'Climbs step by step, shorter phrases, rising tension toward the chorus.',
      chorus: 'Upper-middle of the range, longer notes on 1 and 3, the hook on the first bar, repeated.',
      bridge: 'A new contour and register (lower or higher than the chorus), different rhythm.',
      solo: 'Silent, or ad-libs on the last bars.',
      outro: 'The hook repeated, ending on the root or the third, held.',
    },
    avoid: [
      'Long stretches at the top of the range.',
      'Leaps over an octave.',
      'Phrases with no room to breathe.',
      'Notes against the chord on strong beats (a semitone from a chord tone).',
      'Melodies that copy the bass line.',
    ],
  },
  harmony: {
    instrument: 'harmony vocal',
    role: 'Thickens the lead on the important words: same rhythm, another note of the chord.',
    meter: '4/4',
    principles: [
      'Same rhythm and words as the lead, on the phrases that matter (chorus, hooks), not everywhere.',
      'Parallel to the lead a diatonic third above or below (in the key), a sixth below as an alternative.',
      'Where the third is not a chord tone, use the nearest chord tone instead; never a semitone from the lead.',
      'Do not cross the lead: above stays above, below stays below.',
      "Inside the harmony singer's comfortable range.",
    ],
    sections: {
      intro: 'Silent.',
      verse: 'Silent, or only the last words of a phrase.',
      'pre-chorus': 'Enters on the last bar, a third below the lead.',
      chorus: 'The whole chorus, a third above the lead (or below for a darker sound).',
      bridge: 'Only the key phrase.',
      solo: 'Silent.',
      outro: 'With the lead on the last hook.',
    },
    avoid: ['Harmonizing every line.', 'Parallel fifths or octaves with the lead.', 'Semitone clashes with the lead.'],
  },
  backing: {
    instrument: 'backing vocals',
    role: 'A soft pad or answers behind the lead: oohs, aahs, echoes of the hook.',
    meter: '4/4',
    principles: [
      'Long notes (a half note or more) on chord tones, changing with the chords.',
      'Move by the smallest step to the next chord.',
      'Sing when the lead rests (answers), or hold under it without rhythm of its own.',
      'Below the lead in register, or well above it, never on the same notes.',
      'Several backing lines are separate parts, each one note at a time.',
    ],
    sections: {
      intro: 'Optional pad: "ooh" on the root or third of each chord, a whole note per bar.',
      verse: 'Silent, or a soft "ooh" in the second half.',
      'pre-chorus': 'Pad rising with the harmony.',
      chorus: 'Pad on the chords, or an answer of the hook in the lead rests.',
      bridge: 'Pad, or silent for contrast.',
      solo: 'Pad, low.',
      outro: 'Answers of the hook, last chord held.',
    },
    avoid: ['Rhythm that competes with the lead.', 'Notes on top of the lead.', 'Busy lines: backing is felt, not followed.'],
  },
};
