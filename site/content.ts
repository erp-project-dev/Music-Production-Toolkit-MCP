// The hand-written part of the site: what does not come from the code.
// Every MCP in mcps/ needs an entry here; build.ts fails when one is missing.

export interface McpPage {
  /** Short line under the name, for people (the code's summary is for the AI). */
  tagline: string;
  /** Requests a user would type, in plain words. */
  examples: string[];
}

export const MCP_PAGES: Record<string, McpPage> = {
  'fender-studio': {
    tagline: 'Your hands inside Fender Studio Pro: tracks, tempo, markers and live MIDI.',
    examples: [
      'Set up a rock song: drums, bass, two rhythm guitars, a lead and a vocal.',
      'Read the MIDI on the bass track from bar 9 to bar 17.',
      'Write these keys notes on the piano track, over the chorus.',
    ],
  },
  drummer: {
    tagline: 'A drummer that knows your kit: EZdrummer 3, or any General MIDI plugin.',
    examples: [
      'Write a half-time groove for the verse at 92 BPM, for EZdrummer 3.',
      'Add a snare fill at the end of bar 8 that builds into the chorus.',
      'Check this drum MIDI: can one drummer actually play it?',
    ],
  },
  bassist: {
    tagline: 'Bass lines locked to the kick, inside the range of your bass plugin.',
    examples: [
      'Write a bass line for the chorus over Am – F – C – G, locked to the kick.',
      'Find an EZbass groove for a straight rock verse and adapt it to my chords.',
    ],
  },
  keyboardist: {
    tagline: 'Two hands on 88 keys, humanized by default, quantized when you ask.',
    examples: ['Play soft pad chords for the intro, whole notes, left hand low.', 'Write a piano part for the bridge, 100% quantized.'],
  },
  guitarist: {
    tagline: 'Rhythm and lead in your tuning, with every chord checked on the fretboard.',
    examples: ['I play in drop D: write a palm-muted riff for the verse.', 'Give me the tab for these chords in standard tuning.'],
  },
  vocalist: {
    tagline: 'Melody ideas a real singer can sing: lead, harmony and backing.',
    examples: ['Write a lead melody for the chorus for a tenor, in A minor.', 'Add a third-above harmony to this lead line.'],
  },
  lyricist: {
    tagline: 'Lyrics in any language, ready to copy, fitted to your melody.',
    examples: [
      'Write lyrics in Spanish about leaving home: verse, pre-chorus, chorus.',
      'Fit these lines to the vocal melody, one syllable per note.',
    ],
  },
  suno: {
    tagline: 'A ready-to-paste Suno prompt from your lyrics, structure and style.',
    examples: ['Turn my lyrics and this structure into a Suno prompt: alternative rock, female vocal.'],
  },
  'audio-analysis': {
    tagline: 'From a recording to notes: drums, bass or a synth line.',
    examples: [
      'Transcribe this drum loop at 120 BPM into hits I can put on the drum track.',
      'Get the notes of this bass recording; it starts at bar 5.',
    ],
  },
};

/** The flow the site shows: how the MCPs work together, the AI between them. */
export const FLOW = [
  { who: 'You', what: 'Ask in plain words: “a bass line for the chorus, locked to the kick”.' },
  { who: 'Musician MCP', what: 'Composes the part with its own criteria and checks it can be played.' },
  { who: 'MIDI file', what: 'Writes a new .mid file. Your existing files are never overwritten.' },
  { who: 'DAW MCP', what: 'If you agree, writes the notes on the live track, and confirms what the DAW did.' },
];
