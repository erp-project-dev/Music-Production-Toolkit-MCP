import type { CompositionCriteria } from '@mpm/core/contracts/composition.contract.ts';

/** What to ask before writing: never assumed. */
export const LYRICS_QUESTIONS: readonly string[] = [
  'The language of the lyrics.',
  'The structure of the song: its sections in order (from the user, or from the song metadata if there is one).',
  'The theme: what the song is about, and the point of view (I, you, they).',
  'The tone and the references (artists, songs) the user wants it to sound like.',
  'The rhyme scheme per section (ABAB, AABB, ABCB…) or free.',
  'Optional: the melody to fit the lyrics to (a MIDI file, or its notes from wherever the user has them: a live track, a recording turned into notes, a reference).',
];

/** Section labels as they appear in the block (the user may name them otherwise). */
export const SECTION_LABELS: readonly string[] = [
  'Intro',
  'Verse I',
  'Verse II',
  'Verse III',
  'Pre-Chorus',
  'Chorus',
  'Post-Chorus',
  'Bridge',
  'Outro',
];

export const LYRICS_COMPOSITION: CompositionCriteria = {
  instrument: 'lyrics',
  role: 'Say one idea the listener remembers: the verses tell, the chorus states it, the bridge turns it.',
  meter: '4/4',
  principles: [
    'Write in the language the user said, as a native writer of it would.',
    'One central idea; the title lives in the chorus, ideally in its first or last line.',
    'Concrete images (places, objects, gestures) over abstract words.',
    'Parallel sections keep the metre: Verse II has the same number of lines and syllables per line as Verse I, so it fits the same melody.',
    'Stressed syllables fall on strong beats; open vowels on long or high notes.',
    'Short lines in the chorus, easy to sing back; the verse can be more talkative.',
    'Rhyme serves the meaning; never bend the word order to reach it.',
  ],
  sections: {
    intro: 'Usually no lyrics; or the chorus hook once.',
    verse: 'The story and the details; 4 lines is the usual starting point.',
    'pre-chorus': 'Shorter lines, rising tension, prepares the title without saying it.',
    chorus: 'The title and the central idea; repeated word for word every time.',
    bridge: 'A new angle (a confession, a change of time or of point of view); new rhyme.',
    outro: 'The hook or the title repeated, or one closing image.',
  },
  avoid: [
    'Clichés of the language unless turned in a new way.',
    'Forcing the word order to make a rhyme.',
    'Filler words to reach a syllable count.',
    'Changing the chorus from one time to the next.',
    'More than one idea per chorus.',
  ],
};
