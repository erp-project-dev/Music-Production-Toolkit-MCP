import type { VoiceProfile, VoiceType } from '../types/vocal.interface.ts';

/**
 * Typical ranges of trained pop/rock singers, in MIDI pitch (C3 = 60).
 * Comfortable: where most of a line should sit. Extremes: peaks only.
 * A singer's own range (custom) replaces these.
 */
export const VOICES: Readonly<Record<VoiceType, VoiceProfile>> = {
  soprano: { type: 'soprano', description: 'female, high', comfortable: { low: 60, high: 81 }, extremes: { low: 57, high: 84 } },
  'mezzo-alto': {
    type: 'mezzo-alto',
    description: 'female, medium to low',
    comfortable: { low: 57, high: 77 },
    extremes: { low: 53, high: 81 },
  },
  tenor: { type: 'tenor', description: 'male, high', comfortable: { low: 48, high: 69 }, extremes: { low: 45, high: 72 } },
  baritone: { type: 'baritone', description: 'male, medium', comfortable: { low: 45, high: 65 }, extremes: { low: 41, high: 69 } },
  bass: { type: 'bass', description: 'male, low', comfortable: { low: 40, high: 62 }, extremes: { low: 38, high: 65 } },
};

/** What the AI asks before writing any vocal line, in order. */
export const VOCAL_QUESTIONS: readonly string[] = [
  'Who sings it: male or female, and which voice type? If unsure, ask for the lowest and highest note they sing comfortably and use that as a custom range.',
  'Key, chords per section, tempo and meter of the song (or a MIDI part of the song to read them from).',
  'For harmony and backing: the same singer (doubling) or another voice? Then ask that voice too.',
  'Optional: lyrics (to fit the rhythm to the syllables), style and references.',
];
