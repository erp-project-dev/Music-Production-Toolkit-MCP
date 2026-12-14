// The track layout: what the user asks for, and the plan derived from it by
// the naming convention (see utils/naming.util.ts and tools/layout/plan.util.ts).

export type TrackType = 'audio-mono' | 'audio-stereo' | 'instrument';
export type Side = 'left' | 'right';

/** One requested track, described by parts; the name is derived. */
export interface TrackRequest {
  /** What it is: guitar, bass, drums, synth, vocal… */
  instrument: string;
  /** What it does: riff, lead, pad, backing… Optional for a lone track. */
  role?: string | undefined;
  side?: Side | undefined;
  type: TrackType;
  /** -100 … 100. Defaults: left -100, right 100, lone track 0. */
  pan?: number | undefined;
}

export interface PlannedTrack {
  name: string;
  type: TrackType;
  instrument: string;
  role: string | null;
  pan: number;
  /** Folder it goes into, or null when it stays loose. */
  folder: string | null;
  /** Bus its output goes to, or null. */
  bus: string | null;
}

export interface PlannedGroup {
  name: string;
  /** Already in the song: only add to it. */
  exists: boolean;
  /** New tracks that join it. */
  tracks: string[];
  /** Tracks already in the song that join it too (the rule applies to them as well). */
  existingTracks: string[];
}

export interface LayoutPlan {
  tracks: PlannedTrack[];
  folders: PlannedGroup[];
  buses: PlannedGroup[];
}

export interface LayoutProblem {
  code: 'NEEDS_INPUT' | 'ALREADY_EXISTS' | 'INVALID_INPUT';
  message: string;
}
