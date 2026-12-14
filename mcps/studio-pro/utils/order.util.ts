// Layout order of the groups: rhythm section first, voices last. An
// instrument not listed goes after the listed ones, before vocals.
export const INSTRUMENT_ORDER = ['drums', 'percussion', 'bass', 'synth', 'keys', 'guitar'] as const;
const LAST = ['vocal'];

export function instrumentRank(instrument: string): number {
  if (LAST.includes(instrument)) return 1000 + LAST.indexOf(instrument);
  const i = INSTRUMENT_ORDER.indexOf(instrument as (typeof INSTRUMENT_ORDER)[number]);
  return i < 0 ? 500 : i;
}

/** Items in layout order, stable within an instrument. */
export const inLayoutOrder = <T extends { instrument: string }>(items: readonly T[]): T[] =>
  items
    .map((r, i) => ({ r, i }))
    .sort((a, b) => instrumentRank(a.r.instrument) - instrumentRank(b.r.instrument) || a.i - b.i)
    .map((x) => x.r);
