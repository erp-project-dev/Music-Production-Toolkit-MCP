import type { BassLayout } from '../types/bass.interface.ts';

/**
 * EZbass plays plain notes from A0 to E4 (33–76), named like Toontrack and
 * Toontrack naming: C3 = MIDI 60, so C1 = 36. Source: Toontrack's "EZbass Key Switch
 * Layout" (/Library/Documentation/Toontrack/), checked against the 1256 factory
 * MIDI files of EZbass 1.3.4. Its key switches (slap, slides, mutes…) are not
 * written: basic playing only.
 */
export const SOURCE = '/Library/Documentation/Toontrack/EZbass Key Switch Layout.pdf';

/** Below the playable range: EZbass key switches. Factory grooves use them; we do not. */
export const KEY_SWITCH_ZONE = { low: 15, high: 32 } as const;

export const EZBASS: BassLayout = {
  engine: 'EZbass',
  playable: { low: 33, high: 76 },
  /** Lowest note observed by the user on their bass in the DAW (C1). */
  usualLow: 36,
};

/** The layout for the range the user chose: EZbass, or another plugin's own range. */
export function layoutFor(range: 'ezbass' | { low: number; high: number }): BassLayout {
  if (range === 'ezbass') return EZBASS;
  return { engine: 'the bass plugin', playable: { low: range.low, high: range.high }, usualLow: range.low };
}

export { noteName } from '@mpm/core/midi/note-name.util.ts';
