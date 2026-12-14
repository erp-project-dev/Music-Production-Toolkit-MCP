/** Guitar parts: what one guitarist plays, on a fretboard with a chosen tuning. */

export const GUITAR_PARTS = ['rhythm', 'lead'] as const;
export type GuitarPart = (typeof GUITAR_PARTS)[number];

export const TUNING_IDS = ['standard', 'drop-d', 'eb-standard', 'd-standard', 'drop-c', 'seven-standard', 'seven-drop-a'] as const;
export type TuningId = (typeof TUNING_IDS)[number];

/** Open strings, lowest first, as MIDI pitches (C3 = 60). */
export interface Tuning {
  id: string;
  name: string;
  strings: readonly number[];
}

/** Which tuning the user plays: a known one, or its own open strings. Never assumed. */
export type TuningChoice = TuningId | { strings: number[] };

/** Where a chord is played: one fret per string, lowest string first; null = not played. */
export interface Fingering {
  beat: number;
  frets: (number | null)[];
  /** Like a chord chart, lowest string first: "x32010". */
  tab: string;
}

export interface GuitarIssue {
  code: string;
  message: string;
  notes: number[];
}

export interface GuitarValidation {
  valid: boolean;
  part: GuitarPart;
  tuning: string;
  issues: GuitarIssue[];
  warnings: string[];
  fingerings: Fingering[];
  summary: { notes: number; lowest: string | null; highest: string | null };
  soundChecked: false;
}
