import type { MeterAt, RoleHit } from '../types/drum-roles.interface.ts';

/** The drum criteria this completion follows, said with every result. */
export const COMPLETION_CRITERIA = [
  'One timekeeper per bar: closed hi-hat or ride, in eighths (1 & 2 & 3 & 4 &), never both.',
  'Every new section starts with kick + crash on beat 1 of its first bar (verse may skip the crash).',
];

const EPS = 1e-6;
/** A bar whose timekeeper plays at least this share of its eighths is meant to play them all. */
const TIMEKEEPER_SHARE = 0.6;
/** Snare hits in the second half of a bar that make it a fill. */
const FILL_SNARES = 3;

export interface Completion {
  hits: RoleHit[];
  added: { timekeeper: number; crash: number; kick: number };
  criteria: string[];
}

/** Bars (start beat, length in beats) from the meter map up to `end`. */
export function bars(meters: readonly MeterAt[], end: number): { start: number; length: number }[] {
  const sorted = [...meters].sort((a, b) => a.beat - b.beat);
  const out: { start: number; length: number }[] = [];
  sorted.forEach((m, i) => {
    const until = sorted[i + 1]?.beat ?? end;
    for (let b = m.beat; b < until - EPS; b += m.numerator) out.push({ start: b, length: m.numerator });
  });
  return out;
}

/**
 * Completes what an analysis of a drum recording could not hear, following the
 * drum criteria: the timekeeper keeps its eighths through the bar, and a new
 * section (the bar after a fill) starts with kick + crash on beat 1. Heard hits
 * are never moved or removed (a hi-hat on a section's beat 1 becomes its crash);
 * every added or changed hit says `added: true`.
 */
export function completeDrums(heard: readonly RoleHit[], meters: readonly MeterAt[]): Completion {
  const hits = heard.map((h) => ({ ...h }));
  const added = { timekeeper: 0, crash: 0, kick: 0 };
  const end = Math.max(0, ...hits.map((h) => h.beat)) + EPS;
  const has = (role: RoleHit['role'], beat: number) => hits.some((h) => h.role === role && Math.abs(h.beat - beat) < EPS);
  const inBar = (role: RoleHit['role'], s: number, l: number) =>
    hits.filter((h) => h.role === role && h.beat >= s - EPS && h.beat < s + l - EPS);
  const all = bars(meters, end);
  all.forEach((bar, i) => {
    const hats = inBar('hihat', bar.start, bar.length);
    const eighths = Array.from({ length: bar.length * 2 }, (_, k) => bar.start + k / 2);
    const played = eighths.filter((b) => has('hihat', b));
    if (played.length / eighths.length >= TIMEKEEPER_SHARE && played.length < eighths.length) {
      const vel = Math.max(40, Math.round(hats.reduce((n, h) => n + h.velocity, 0) / hats.length) - 10);
      for (const b of eighths)
        if (!has('hihat', b) && !has('crash', b)) {
          hits.push({ role: 'hihat', beat: b, velocity: vel, added: true });
          added.timekeeper++;
        }
    }
    const next = all[i + 1];
    const fill = inBar('snare', bar.start + bar.length / 2, bar.length / 2).length >= FILL_SNARES;
    if (fill && next && hits.some((h) => !h.added && h.beat >= next.start - EPS && h.beat < next.start + next.length - EPS)) {
      if (!has('crash', next.start)) {
        // The crash takes the timekeeper's hand on that beat (what was heard there is usually the crash).
        const hat = hits.find((h) => h.role === 'hihat' && Math.abs(h.beat - next.start) < EPS);
        if (hat) {
          hat.role = 'crash';
          hat.velocity = Math.max(hat.velocity, 115);
          hat.added = true;
        } else hits.push({ role: 'crash', beat: next.start, velocity: 115, added: true });
        added.crash++;
      }
      if (!has('kick', next.start)) {
        hits.push({ role: 'kick', beat: next.start, velocity: 110, added: true });
        added.kick++;
      }
    }
  });
  hits.sort((a, b) => a.beat - b.beat || a.role.localeCompare(b.role));
  return {
    hits,
    added,
    criteria: [...COMPLETION_CRITERIA],
  };
}
