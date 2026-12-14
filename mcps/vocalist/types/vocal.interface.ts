/** Vocal lines: one singer, one note at a time, inside what that voice reaches. */

export const VOCAL_PARTS = ['lead', 'harmony', 'backing'] as const;
export type VocalPart = (typeof VOCAL_PARTS)[number];

export const VOICE_TYPES = ['soprano', 'mezzo-alto', 'tenor', 'baritone', 'bass'] as const;
export type VoiceType = (typeof VOICE_TYPES)[number];

export interface PitchRange {
  low: number;
  high: number;
}

/** A voice type: where it sings comfortably, and how far it reaches at the edges. */
export interface VoiceProfile {
  type: VoiceType;
  /** In plain words, for the user: e.g. "female, high". */
  description: string;
  comfortable: PitchRange;
  extremes: PitchRange;
}

/** Who sings a line: a voice type, or the singer's own comfortable range. Never assumed. */
export type VoiceChoice = { type: VoiceType } | { custom: PitchRange };

export interface VocalIssue {
  code: string;
  message: string;
  notes: number[];
}

export interface VocalValidation {
  valid: boolean;
  part: VocalPart;
  voice: string;
  issues: VocalIssue[];
  warnings: string[];
  summary: { notes: number; lowest: string | null; highest: string | null };
  soundChecked: false;
}
