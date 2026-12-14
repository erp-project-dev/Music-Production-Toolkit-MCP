import type { KeysLayout } from '../types/keys.interface.ts';

/**
 * A keys plugin plays the 88 piano keys, named like Toontrack and Studio Pro:
 * C3 = MIDI 60, so A-1 (21) to C7 (108). Synths and organs may be narrower.
 */
export const PIANO: KeysLayout = { engine: 'the keys plugin', range: { low: 21, high: 108 } };
