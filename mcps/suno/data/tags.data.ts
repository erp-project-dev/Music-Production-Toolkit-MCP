/** Section tags Suno reads reliably (none is officially documented: keep to these). */
export const SECTION_TAGS: readonly string[] = [
  'Intro',
  'Verse',
  'Pre-Chorus',
  'Chorus',
  'Post-Chorus',
  'Hook',
  'Bridge',
  'Breakdown',
  'Interlude',
  'Instrumental',
  'Solo',
  'Guitar Solo',
  'Outro',
  'End',
];

/** Other names a section may have (any case), to Suno's tag. */
export const TAG_ALIASES: Readonly<Record<string, string>> = {
  verso: 'Verse',
  estrofa: 'Verse',
  'pre-coro': 'Pre-Chorus',
  precoro: 'Pre-Chorus',
  prechorus: 'Pre-Chorus',
  coro: 'Chorus',
  estribillo: 'Chorus',
  puente: 'Bridge',
  'solo de guitarra': 'Guitar Solo',
  final: 'Outro',
};

export const SUNO_QUESTIONS: readonly string[] = [
  'Which Suno model the user generates with (the limits depend on it).',
  'The style: genre and subgenre, mood, voice (male/female, type), main instruments, tempo, key; written in English whatever the language of the lyrics.',
  'Styles or sounds to keep out, if any.',
  'The title.',
];

export const STYLE_GUIDE: readonly string[] = [
  'English, comma-separated descriptors, most important first: genre, subgenre, mood, vocals, instruments, production, tempo, key.',
  'No artist names: describe their sound instead (e.g. "neoclassical shred guitar" rather than a name).',
  'The lyrics stay in their own language; Suno sings it.',
  'A cue in a tag says how a section is played: [Chorus: powerful, belted], [Guitar Solo: neoclassical harmonic minor shred].',
  'Backing vocals go in parentheses inside a lyric line.',
];
