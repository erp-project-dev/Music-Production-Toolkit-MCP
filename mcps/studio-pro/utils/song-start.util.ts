import type { SongStart } from '../types/live-midi.interface.ts';

/** Songs start on bar 2: bar 1 stays empty as a lead-in. */
export const SONG_START_BAR = 2;

type Param = { value: unknown; text: string | null } | null | undefined;

/** Bar 1's length from the transport's time signature ("4/4", or numerator/denominator). */
function meter(settings: Record<string, Param>): { numerator: number; denominator: number } | null {
  const num = settings.numerator?.value,
    den = settings.denominator?.value;
  if (typeof num === 'number' && typeof den === 'number' && num > 0 && den > 0) return { numerator: num, denominator: den };
  const text = settings.timeSignature?.text ?? (typeof settings.timeSignature?.value === 'string' ? settings.timeSignature.value : null);
  const m = text ? /^\s*(\d+)\s*\/\s*(\d+)\s*$/.exec(text) : null;
  return m ? { numerator: Number(m[1]), denominator: Number(m[2]) } : null;
}

/** Where the song starts, in absolute beats, or null if the time signature cannot be read. */
export function songStart(settings: Record<string, Param>): SongStart | null {
  const m = meter(settings);
  if (!m || ![1, 2, 4, 8, 16, 32].includes(m.denominator)) return null;
  return { bar: SONG_START_BAR, beat: ((SONG_START_BAR - 1) * m.numerator * 4) / m.denominator };
}
