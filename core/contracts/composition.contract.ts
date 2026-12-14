/**
 * How a musician MCP writes for its instrument: the direction the AI follows when it
 * writes a part. Each musician (drummer, bassist, keyboardist…) gives one. It is
 * musical criteria, not a check: validation only says what is playable.
 */
export interface CompositionCriteria {
  instrument: string;
  /** What this instrument does in the band. */
  role: string;
  /** The meter these patterns are written for. Other meters only when the user asks. */
  meter: '4/4';
  /** How to write it, in order of importance. */
  principles: readonly string[];
  /** A concrete starting pattern per section, in beats of one 4/4 bar (1 2 3 4, "&" = the eighth after). */
  sections: Readonly<Record<string, string>>;
  /** Common mistakes to stay away from. */
  avoid: readonly string[];
}
