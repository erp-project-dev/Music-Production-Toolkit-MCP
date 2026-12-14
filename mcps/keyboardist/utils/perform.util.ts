import type { Grid, MidiNote } from '@mpm/core/midi/midi-file.util.ts';

import type { KeysLayout } from '../types/keys.interface.ts';

import { DEFAULT_HUMANIZE, type Humanize, humanize } from './humanize.util.ts';
import { type KeysValidation, validateKeys } from './validate.util.ts';

export interface FeelInput {
  feel?: 'humanized' | 'quantized' | undefined;
  humanize?: { [K in keyof Humanize]?: number | undefined } | undefined;
}

/**
 * The composed part is checked on its grid first. Then, unless the user asked
 * for it quantized, it is humanized; what is written is that performance.
 */
export function perform(
  notes: readonly MidiNote[],
  grid: Grid,
  input: FeelInput,
  layout: KeysLayout,
  bounds: { from: number; to?: number | undefined },
): { composed: KeysValidation; played: MidiNote[]; feel: 'humanized' | 'quantized'; humanize: Humanize | null } {
  const composed = validateKeys(notes, grid, layout);
  const feel = input.feel ?? 'humanized';
  if (feel === 'quantized') return { composed, played: [...notes], feel, humanize: null };
  const h: Humanize = {
    ...DEFAULT_HUMANIZE,
    ...Object.fromEntries(Object.entries(input.humanize ?? {}).filter(([, v]) => v !== undefined)),
  };
  return { composed, played: humanize(notes, h, bounds), feel, humanize: h };
}
