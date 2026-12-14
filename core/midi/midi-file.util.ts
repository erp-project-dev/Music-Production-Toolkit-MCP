import { type MidiData, type MidiEvent, parseMidi, writeMidi } from 'midi-file';

import { MpmError } from '../errors/mpm.error.ts';
import { digest, readBounded } from '../files/file.util.ts';

/** One note: absolute MIDI pitch, quarter-note beats from song start. */
export interface MidiNote {
  pitch: number;
  beat: number;
  length: number;
  velocity: number;
}
/** An exact binary or triplet grid; division 16 = sixteenth notes. */
export interface Grid {
  division: number;
  triplet: boolean;
}
export const gridStep = (grid: Grid): number => (4 / grid.division) * (grid.triplet ? 2 / 3 : 1);

export interface Timeline {
  tempos: { beat: number; bpm: number }[];
  meters: { beat: number; numerator: number; denominator: number }[];
}
export interface TimedEvent {
  tick: number;
  event: MidiEvent;
  order: number;
}
export function absoluteEvents(events: readonly MidiEvent[]): TimedEvent[] {
  let tick = 0;
  return events.map((event, order) => {
    tick += event.deltaTime;
    return { tick, event, order };
  });
}
const tickAt = (beat: number, ppq: number): number => {
  const tick = beat * ppq;
  if (!Number.isSafeInteger(Math.round(tick)) || tick > 0x0fffffff || Math.abs(tick - Math.round(tick)) > 1e-6)
    throw new MpmError(
      'INVALID_INPUT',
      'The PPQ cannot represent an exact note/timeline position, or the MIDI exceeds its tick limit. Choose a PPQ divisible by the requested subdivisions.',
    );
  return Math.round(tick);
};
function deltas(items: TimedEvent[]): MidiEvent[] {
  const ends = items.filter((x) => x.event.type === 'endOfTrack');
  const rest = items.filter((x) => x.event.type !== 'endOfTrack');
  const endTick = Math.max(0, ...rest.map((x) => x.tick), ...ends.map((x) => x.tick));
  rest.sort((a, b) => a.tick - b.tick || a.order - b.order);
  rest.push({ tick: endTick, event: { type: 'endOfTrack', deltaTime: 0, meta: true }, order: Number.MAX_SAFE_INTEGER });
  let previous = 0;
  return rest.map(({ tick, event }) => {
    const result = { ...event, deltaTime: tick - previous };
    previous = tick;
    return result;
  });
}
function noteEvents(notes: readonly MidiNote[], ppq: number, channel: number): TimedEvent[] {
  return notes.flatMap((n, i) => [
    {
      tick: tickAt(n.beat, ppq),
      event: { type: 'noteOn' as const, deltaTime: 0, channel, noteNumber: n.pitch, velocity: n.velocity },
      order: 2_000_000_000 + i * 2 + 1,
    },
    {
      tick: tickAt(n.beat + n.length, ppq),
      event: { type: 'noteOff' as const, deltaTime: 0, channel, noteNumber: n.pitch, velocity: 0 },
      order: -1_000_000 + i * 2,
    },
  ]);
}

export function validateTimeline(timeline: Timeline): void {
  for (const list of [timeline.tempos, timeline.meters]) {
    if (list[0]?.beat !== 0 || list.some((v, i) => i > 0 && v.beat <= (list[i - 1]?.beat ?? Infinity)))
      throw new MpmError('INVALID_INPUT', 'Tempo and meter maps must start at beat 0 and have strictly increasing beat positions.');
  }
  for (let i = 1; i < timeline.meters.length; i++) {
    const previous = timeline.meters[i - 1],
      next = timeline.meters[i];
    if (!previous || !next) continue;
    const bars = (next.beat - previous.beat) / ((previous.numerator * 4) / previous.denominator);
    if (Math.abs(bars - Math.round(bars)) > 1e-7)
      throw new MpmError('INVALID_INPUT', 'Meter changes must fall on a bar boundary under the preceding meter.');
  }
}
export function beatToBar(beat: number, meters: Timeline['meters']): { bar: number; beatInBar: number } {
  let firstBar = 1;
  for (let i = 0; i < meters.length; i++) {
    const meter = meters[i],
      next = meters[i + 1];
    if (!meter) continue;
    const barLength = (meter.numerator * 4) / meter.denominator;
    if (!next || beat < next.beat) {
      const offset = beat - meter.beat;
      const bars = Math.floor((offset + 1e-9) / barLength);
      return { bar: firstBar + bars, beatInBar: offset - bars * barLength };
    }
    firstBar += (next.beat - meter.beat) / barLength;
  }
  throw new MpmError('INVALID_INPUT', 'No time signature covers this beat.');
}

export function encodeNotes(notes: readonly MidiNote[], timeline: Timeline, ppq: number, channel: number): Buffer {
  validateTimeline(timeline);
  const events: TimedEvent[] = [
    ...timeline.tempos.map((t, order) => ({
      tick: tickAt(t.beat, ppq),
      event: { type: 'setTempo' as const, deltaTime: 0, meta: true as const, microsecondsPerBeat: Math.round(60_000_000 / t.bpm) },
      order,
    })),
    ...timeline.meters.map((t, order) => ({
      tick: tickAt(t.beat, ppq),
      event: {
        type: 'timeSignature' as const,
        deltaTime: 0,
        meta: true as const,
        numerator: t.numerator,
        denominator: t.denominator,
        metronome: 24,
        thirtyseconds: 8,
      },
      order: 1000 + order,
    })),
    ...noteEvents(notes, ppq, channel),
  ];
  const midi: MidiData = { header: { format: 0, numTracks: 1, ticksPerBeat: ppq }, tracks: [deltas(events)] };
  const data = Buffer.from(writeMidi(midi));
  inspectMidi(data); // Validate balanced note lifecycles in the serialized file.
  return data;
}

/** `skipZeroLength` reads third-party files that contain zero-length notes (they are counted, not returned). */
export function inspectMidi(bytes: Uint8Array, options: { skipZeroLength?: boolean } = {}) {
  let skipped = 0;
  const midi = parseMidi(bytes);
  const ppq = midi.header.ticksPerBeat;
  if (!ppq || midi.header.format === 2)
    throw new MpmError('NOT_SUPPORTED', 'Only synchronous PPQ MIDI formats 0/1 are supported; SMPTE and format 2 are not guessed.');
  const tempos: Timeline['tempos'] = [],
    meters: Timeline['meters'] = [];
  const tracks = midi.tracks.map((events, trackIndex) => {
    const active = new Map<string, { tick: number; velocity: number; pitch: number; channel: number }>();
    const notes: (MidiNote & { channel: number })[] = [];
    const otherEvents: string[] = [];
    for (const { tick, event } of absoluteEvents(events)) {
      if (event.type === 'setTempo') tempos.push({ beat: tick / ppq, bpm: 60_000_000 / event.microsecondsPerBeat });
      if (event.type === 'timeSignature') meters.push({ beat: tick / ppq, numerator: event.numerator, denominator: event.denominator });
      if (event.type === 'noteOn' || event.type === 'noteOff') {
        const key = `${event.channel}:${event.noteNumber}`;
        if (event.type === 'noteOn' && event.velocity > 0) {
          if (active.has(key))
            throw new MpmError('INVALID_INPUT', 'MIDI contains overlapping/unbalanced Note On events on the same channel and pitch.');
          active.set(key, { tick, velocity: event.velocity, pitch: event.noteNumber, channel: event.channel + 1 });
        } else {
          const on = active.get(key);
          if (on && tick === on.tick && options.skipZeroLength) {
            skipped++;
            active.delete(key);
            continue;
          }
          if (!on || tick <= on.tick) throw new MpmError('INVALID_INPUT', 'MIDI contains unmatched Note Off or zero-length notes.');
          notes.push({ pitch: on.pitch, velocity: on.velocity, beat: on.tick / ppq, length: (tick - on.tick) / ppq, channel: on.channel });
          active.delete(key);
        }
      } else if (!['setTempo', 'timeSignature', 'trackName', 'endOfTrack'].includes(event.type)) otherEvents.push(event.type);
    }
    if (active.size) throw new MpmError('INVALID_INPUT', 'MIDI contains notes with no Note Off.');
    notes.sort((a, b) => a.beat - b.beat || a.pitch - b.pitch);
    return { trackIndex, notes, otherEvents: [...new Set(otherEvents)] };
  });
  const unique = <T extends { beat: number }>(items: T[]): T[] => {
    items.sort((a, b) => a.beat - b.beat);
    return items.filter((t, i) => {
      const previous = items[i - 1];
      if (previous?.beat === t.beat && JSON.stringify(previous) !== JSON.stringify(t))
        throw new MpmError('AMBIGUOUS', 'Conflicting tempo or meter events exist at the same tick.');
      return previous?.beat !== t.beat;
    });
  };
  return {
    sha256: digest(bytes),
    ppq,
    format: midi.header.format,
    tracks,
    timeline: { tempos: unique(tempos), meters: unique(meters) },
    ...(skipped ? { skippedZeroLengthNotes: skipped } : {}),
    midi,
  };
}
export const readMidi = (path: string, options: { skipZeroLength?: boolean } = {}) =>
  inspectMidi(readBounded(path, 32 * 1024 * 1024), options);

export function replaceNotes(
  bytes: Uint8Array,
  trackIndex: number,
  channel: number,
  start: number,
  end: number,
  replacements: readonly MidiNote[],
): Buffer {
  const inspected = inspectMidi(bytes);
  const { midi, ppq } = inspected;
  const track = midi.tracks[trackIndex];
  if (!track) throw new MpmError('NOT_FOUND', 'The selected MIDI track does not exist.');
  const notes = inspected.tracks[trackIndex]?.notes.filter((n) => n.channel === channel + 1) ?? [];
  if (notes.some((n) => (n.beat < start && n.beat + n.length > start) || (n.beat < end && n.beat + n.length > end)))
    throw new MpmError('NEEDS_INPUT', 'A note crosses the replacement boundary. Choose a range that preserves whole notes.');
  if (replacements.some((n) => n.beat < start || n.beat + n.length > end + 1e-7))
    throw new MpmError('INVALID_INPUT', 'Replacement notes must fit entirely inside the explicit edit range.');
  const fromTick = tickAt(start, ppq),
    toTick = tickAt(end, ppq);
  const filtered = absoluteEvents(track).filter(({ tick, event }) => {
    if ((event.type !== 'noteOn' && event.type !== 'noteOff') || event.channel !== channel) return true;
    const on = event.type === 'noteOn' && event.velocity > 0;
    return on ? tick < fromTick || tick >= toTick : tick <= fromTick || tick > toTick;
  });
  midi.tracks[trackIndex] = deltas([
    ...filtered.map((x) => ({ ...x, order: x.order + 1_000_000_000 })),
    ...noteEvents(replacements, ppq, channel),
  ]);
  const output = Buffer.from(writeMidi(midi));
  inspectMidi(output);
  return output;
}
