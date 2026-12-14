import type { MidiNote } from '@mpm/core/midi/midi-file.util.ts';

/** How much a humanized performance may move: timing in beats, velocity in steps. */
export interface Humanize {
  /** Largest shift of a note start, in quarter-note beats (0.02 ≈ 10 ms at 120 BPM). */
  timing: number;
  /** Largest change of a velocity, up or down. */
  velocity: number;
  /** Same seed, same result: the dry run and the write play the same. */
  seed: number;
}

export const DEFAULT_HUMANIZE: Humanize = { timing: 0.02, velocity: 8, seed: 1 };

/** Ticks of the finest position written (MIDI files and DAWs at 960 PPQ). */
const TICK = 1 / 960;

/** mulberry32: small, fast, deterministic. */
function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const snap = (beat: number) => Math.round(beat / TICK) * TICK;

/**
 * A player's feel on composed (on-grid) notes: each start moves a little early
 * or late, each velocity a little up or down, and the notes of a chord do not
 * land exactly together. Lengths keep their end with the start. Notes never
 * move before `from` nor start at or after `to`, nor end after `to`;
 * velocities stay 1–127. A key struck again is released just before.
 */
export function humanize(notes: readonly MidiNote[], h: Humanize, bounds: { from: number; to?: number | undefined }): MidiNote[] {
  const next = random(h.seed);
  const spread = () => next() * 2 - 1;
  const out = notes.map((n) => {
    const shift = spread() * h.timing;
    let beat = snap(Math.max(bounds.from, n.beat + shift));
    if (bounds.to !== undefined && beat >= bounds.to) beat = snap(n.beat);
    let length = Math.max(TICK, snap(n.length - (beat - n.beat) * 0.5));
    // A note never ends after the range it was written for.
    if (bounds.to !== undefined && beat + length > bounds.to) length = Math.max(TICK, snap(bounds.to - beat));
    const velocity = Math.min(127, Math.max(1, Math.round(n.velocity + spread() * h.velocity)));
    return { pitch: n.pitch, beat, length, velocity };
  });
  // The same key struck again: the earlier note is released before (a player lifts the key).
  const byPitch = new Map<number, MidiNote[]>();
  for (const n of out) byPitch.set(n.pitch, [...(byPitch.get(n.pitch) ?? []), n]);
  for (const list of byPitch.values()) {
    list.sort((a, b) => a.beat - b.beat);
    for (let i = 0; i + 1 < list.length; i++) {
      const a = list[i],
        b = list[i + 1];
      if (a && b && a.beat + a.length > b.beat) a.length = Math.max(TICK, snap(b.beat - a.beat - TICK));
    }
  }
  return out;
}
