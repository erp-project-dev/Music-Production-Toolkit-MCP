import type { Tuning, TuningId } from '../types/guitar.interface.ts';

/** Sounding pitches of the open strings (C3 = 60): standard low E is 40. */
export const TUNINGS: Readonly<Record<TuningId, Tuning>> = {
  standard: { id: 'standard', name: 'Standard E (E A D G B E)', strings: [40, 45, 50, 55, 59, 64] },
  'drop-d': { id: 'drop-d', name: 'Drop D (D A D G B E)', strings: [38, 45, 50, 55, 59, 64] },
  'eb-standard': { id: 'eb-standard', name: 'E♭ standard (half step down)', strings: [39, 44, 49, 54, 58, 63] },
  'd-standard': { id: 'd-standard', name: 'D standard (whole step down)', strings: [38, 43, 48, 53, 57, 62] },
  'drop-c': { id: 'drop-c', name: 'Drop C (C G C F A D)', strings: [36, 43, 48, 53, 57, 62] },
  'seven-standard': { id: 'seven-standard', name: '7-string standard (B E A D G B E)', strings: [35, 40, 45, 50, 55, 59, 64] },
  'seven-drop-a': { id: 'seven-drop-a', name: '7-string drop A (A E A D G B E)', strings: [33, 40, 45, 50, 55, 59, 64] },
};

/** Frets most guitars have; up to MAX_FRET is accepted with a warning. */
export const USUAL_FRETS = 22;
export const MAX_FRET = 24;
/** Fretted notes of one chord within this many frets: a comfortable hand; up to MAX_SPAN is a stretch. */
export const COMFORT_SPAN = 3;
export const MAX_SPAN = 5;
