/** Said with every analysis, whatever the scenario. */
export const NOTICE =
  'This transcription is not 100% exact: it is an estimate of the recording. Hits that could not be heard are completed following the drum criteria (marked added). Review it by ear.';

/** The situations a drum analysis can meet. */
export const DRUM_SCENARIOS = {
  stems: 'One file per piece (kick, snare, hi-hat…): each file says what it is; only the hits are detected.',
  single:
    'The whole kit in one file: hits are told apart by frequency (kick, snare, hi-hat only), and the rest is completed with the criteria.',
  impossible:
    'The audio has other instruments (a full song): the drums cannot be told apart. Separate the tracks first (stem separation) and analyze the drums stem.',
  silent: 'The audio is silent.',
} as const;

/** The pitch range each pitched instrument is searched in (MIDI). Synth: one line at a time. */
export const PITCH_RANGE = {
  bass: { low: 23, high: 67 }, // B0..G4 (5-string low B to the high frets)
  synth: { low: 36, high: 96 }, // C2..C7
} as const;
