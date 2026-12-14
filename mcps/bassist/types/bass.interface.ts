/** Bass MIDI, the same for every bass engine: plain played notes. Only the range differs. */

/** How a bass engine reads MIDI: the notes it plays. No articulations or key switches. */
export interface BassLayout {
  /** Named in validation messages. */
  engine: string;
  playable: { low: number; high: number };
  /** Lowest note most loaded basses reach; lower notes get a warning, not an error. */
  usualLow: number;
}

export interface BassIssue {
  code: string;
  message: string;
  notes: number[];
}

export interface BassValidation {
  valid: boolean;
  issues: BassIssue[];
  warnings: string[];
  summary: { notes: number; lowest: string | null; highest: string | null };
  soundChecked: false;
}
