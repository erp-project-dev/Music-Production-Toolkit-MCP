/**
 * Where a set of pitches sounding together can be played: each on its own
 * string, within the frets, with the smallest stretch of the fretting hand.
 * Returns the frets per string (lowest string first) or null when impossible.
 */
export function bestFingering(pitches: readonly number[], strings: readonly number[], maxFret: number): (number | null)[] | null {
  if (pitches.length > strings.length) return null;
  const sorted = [...pitches].sort((a, b) => a - b);
  let best: (number | null)[] | null = null;
  let bestCost = Number.POSITIVE_INFINITY;
  const frets: (number | null)[] = strings.map(() => null);
  const cost = () => {
    const fretted = frets.filter((f): f is number => f !== null && f > 0);
    const span = fretted.length ? Math.max(...fretted) - Math.min(...fretted) : 0;
    const played = frets.flatMap((f, s) => (f === null ? [] : [s]));
    // A muted string between played ones is hard to strum.
    const skipped = played.length ? played[played.length - 1]! - played[0]! + 1 - played.length : 0;
    // Fewest muted strings inside, then smallest stretch, then lowest position on the neck.
    return skipped * 1000 + span * 100 + (fretted.length ? Math.min(...fretted) : 0);
  };
  const place = (i: number, from: number) => {
    if (i === sorted.length) {
      const c = cost();
      if (c < bestCost) {
        bestCost = c;
        best = [...frets];
      }
      return;
    }
    const pitch = sorted[i] ?? 0;
    // Higher pitches on higher strings: keeps the voicing in string order.
    for (let s = from; s < strings.length; s++) {
      const fret = pitch - (strings[s] ?? 0);
      if (fret < 0 || fret > maxFret) continue;
      frets[s] = fret;
      place(i + 1, s + 1);
      frets[s] = null;
    }
  };
  place(0, 0);
  return best;
}

/** "x32010": the frets per string, lowest string first; frets over 9 in parentheses. */
export const tab = (frets: readonly (number | null)[]): string =>
  frets.map((f) => (f === null ? 'x' : f > 9 ? `(${f})` : String(f))).join('');

/** Distance between the lowest and highest fretted (not open) note. */
export const spanOf = (frets: readonly (number | null)[]): number => {
  const fretted = frets.filter((f): f is number => f !== null && f > 0);
  return fretted.length ? Math.max(...fretted) - Math.min(...fretted) : 0;
};
