/** What a drum hit is, before any drum map: the analysis returns roles; a drum MCP maps them to its kit. */
export type DrumRole = 'kick' | 'snare' | 'hihat' | 'ride' | 'crash' | 'tom';

/** One hit on the song grid, in quarter-note beats. `added` = completed by the criteria, not heard. */
export interface RoleHit {
  role: DrumRole;
  beat: number;
  velocity: number;
  added?: boolean | undefined;
}

/** A meter change: from this beat, bars of `numerator` quarter notes. */
export interface MeterAt {
  beat: number;
  numerator: number;
}
