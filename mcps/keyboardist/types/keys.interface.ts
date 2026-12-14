/** Keys MIDI, the same for every keys engine: plain notes, two hands. Only the range differs. */
export interface KeysLayout {
  /** Named in validation messages. */
  engine: string;
  range: { low: number; high: number };
}
