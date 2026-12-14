/** Seconds of the audio to song beats, at a constant tempo, then to a grid. */
export interface Alignment {
  /** Song beat (quarter notes from beat 0) where the audio file starts. */
  startBeat: number;
  /** Seconds of the audio before its first grid beat (export pre-roll, latency). */
  offsetSeconds: number;
  bpm: number;
}

export const toBeat = (seconds: number, a: Alignment): number => a.startBeat + ((seconds - a.offsetSeconds) * a.bpm) / 60;

/** Nearest step of the grid, e.g. 0.25 = sixteenths. Rounded to avoid float noise. */
export const snap = (beat: number, step: number): number => Math.round(Math.round(beat / step) * step * 1e6) / 1e6;

/** Strength 0–1 (relative loudness) to a MIDI velocity. */
export const velocityOf = (strength: number): number => Math.max(1, Math.min(127, Math.round(30 + strength * 97)));
