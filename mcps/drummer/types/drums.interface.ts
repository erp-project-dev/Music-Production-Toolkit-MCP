/** Drum MIDI, the same for every drum kit: only the map differs. */
export interface DrumNote {
  pitch: number;
  beat: number;
  length: number;
  velocity: number;
  role?: 'main' | 'fill' | 'ghost' | undefined;
  fillId?: string | undefined;
}

/** One pitch of a drum map: the piece, how it is struck, and with what. */
export interface MapEntry {
  pitch: number;
  piece: string;
  articulation: string;
  limb: 'hand' | 'foot';
  family: 'kick' | 'snare' | 'hi-hat' | 'tom' | 'cymbal' | 'other';
}

/** A drum engine's MIDI map: what each pitch plays. Engines add their own evidence fields. */
export interface DrumMap {
  entries: MapEntry[];
  /** Said with every validation: how far the map can be trusted. */
  warning: string;
}

export interface ValidationIssue {
  code: string;
  message: string;
  notes: number[];
}

export interface DrumValidation<M extends DrumMap = DrumMap> {
  valid: boolean;
  issues: ValidationIssue[];
  warnings: string[];
  map: M;
  soundChecked: false;
}
