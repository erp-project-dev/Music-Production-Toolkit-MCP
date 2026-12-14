import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { parseMidi, writeMidi } from 'midi-file';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { digest } from '@mpm/core/files/file.util.ts';
import { beatToBar, encodeNotes, inspectMidi, replaceNotes } from '@mpm/core/midi/midi-file.util.ts';

import { drummer } from '../index.ts';

import { scratch } from './fixtures.util.ts';

const grid = { division: 32, triplet: false };
const parts = [
  { piece: 'kick', beat: 0, length: 0.125, velocity: 127 },
  { piece: 'snare', beat: 1, length: 0.125, velocity: 127 },
];
const notes = [
  { pitch: 36, beat: 0, length: 0.125, velocity: 127 },
  { pitch: 38, beat: 1, length: 0.125, velocity: 127 },
];
const timeline = {
  tempos: [
    { beat: 0, bpm: 120 },
    { beat: 8, bpm: 146 },
  ],
  meters: [
    { beat: 0, numerator: 4, denominator: 4 },
    { beat: 16, numerator: 3, denominator: 4 },
  ],
};
async function run(name: string, input: Record<string, unknown>): Promise<unknown> {
  const tool = drummer()
    .tools()
    .find((t) => t.name === name);
  if (!tool) throw new Error('Missing drummer tool');
  return tool.run(input);
}

describe('drum MIDI files', () => {
  it('encodes balanced notes with explicit PPQ/tempo/meter and no accidental CC/program events', () => {
    const bytes = encodeNotes(notes, timeline, 960, 9);
    const data = inspectMidi(bytes);
    expect(data.ppq).toBe(960);
    expect(data.tracks[0]?.notes).toEqual(notes.map((n) => ({ ...n, channel: 10 })));
    expect(data.timeline.meters).toEqual(timeline.meters);
    expect(data.timeline.tempos[0]?.bpm).toBe(120);
    expect(data.timeline.tempos[1]?.bpm).toBeCloseTo(146, 3);
    expect(data.tracks[0]?.otherEvents).toEqual([]);
    expect(beatToBar(19, timeline.meters)).toEqual({ bar: 6, beatInBar: 0 });
  });

  it('refuses an inexact PPQ and a meter change away from a bar boundary', () => {
    expect(() => encodeNotes([{ ...notes[0], pitch: 36, velocity: 127, beat: 1 / 3, length: 1 / 3 }], timeline, 100, 9)).toThrow(/PPQ/);
    expect(() =>
      encodeNotes(
        notes,
        {
          ...timeline,
          meters: [
            { beat: 0, numerator: 4, denominator: 4 },
            { beat: 3, numerator: 3, denominator: 4 },
          ],
        },
        960,
        9,
      ),
    ).toThrow(/bar boundary/);
  });

  it('rejects unmatched note lifecycle data and asynchronous/SMPTE MIDI', () => {
    const midi = parseMidi(encodeNotes(notes, timeline, 480, 9));
    const track = midi.tracks[0];
    if (!track) throw new Error('missing track');
    midi.tracks[0] = track.filter((e) => e.type !== 'noteOff');
    expect(() => inspectMidi(Buffer.from(writeMidi(midi)))).toThrow(/no Note Off/);
    midi.header.format = 2;
    expect(() => inspectMidi(Buffer.from(writeMidi(midi)))).toThrow(/formats 0\/1/);
  });

  it('previews without touching disk, validates writes and never overwrites', async () => {
    const dir = scratch(),
      outputPath = join(dir, 'new.mid');
    const input = { operation: 'create', map: 'ezdrummer-3', notes: parts, grid, channel: 10, ppq: 960, timeline, outputPath };
    await expect(run('drums_write_midi', { ...input, dryRun: true })).resolves.toMatchObject({
      ok: true,
      written: false,
      dryRun: true,
    });
    expect(existsSync(outputPath)).toBe(false);
    await expect(run('drums_write_midi', input)).resolves.toMatchObject({
      ok: true,
      written: true,
      liveDawEdited: false,
      soundChecked: false,
      validation: { valid: true },
    });
    const data = readFileSync(outputPath);
    await expect(run('drums_write_midi', input)).rejects.toMatchObject({ code: 'ALREADY_EXISTS' });
    expect(readFileSync(outputPath)).toEqual(data);
    await expect(run('drums_read_midi', { path: outputPath })).resolves.toMatchObject({
      sha256: digest(data),
      ppq: 960,
      soundChecked: false,
    });
  });

  it('writes nothing when an articulation, quantization or musical velocity validation fails', async () => {
    const outputPath = join(scratch(), 'invalid.mid');
    for (const invalid of [
      [{ piece: 'kick', beat: 0.01, length: 0.125, velocity: 127 }],
      [{ piece: 'snare', beat: 0, length: 0.125, velocity: 45 }],
    ]) {
      await expect(
        run('drums_write_midi', {
          operation: 'create',
          map: 'ezdrummer-3',
          notes: invalid,
          grid,
          channel: 10,
          ppq: 960,
          timeline,
          outputPath,
          velocityPolicy: 'strong-backbeat',
        }),
      ).resolves.toMatchObject({ ok: false, written: false });
      expect(existsSync(outputPath)).toBe(false);
    }
  });

  it('requires requested choices rather than assuming channel, tempo, meter or PPQ', async () => {
    const outputPath = join(scratch(), 'missing.mid');
    await expect(run('drums_write_midi', { operation: 'create', map: 'gm', notes: parts, grid, outputPath })).rejects.toBeInstanceOf(
      z.ZodError,
    );
    await expect(
      run('drums_write_midi', { operation: 'create', map: 'gm', notes: parts, grid, channel: 10, outputPath }),
    ).rejects.toMatchObject({
      code: 'NEEDS_INPUT',
    });
    expect(existsSync(outputPath)).toBe(false);
  });

  it('edits only the explicit range/channel/track, keeping exact source and backup plus all other events', async () => {
    const dir = scratch(),
      inputPath = join(dir, 'source.mid'),
      outputPath = join(dir, 'edited.mid');
    const originalNotes = [
      { pitch: 36, beat: 0, length: 0.5, velocity: 127 },
      { pitch: 38, beat: 4, length: 0.125, velocity: 100 },
    ];
    const raw = parseMidi(encodeNotes(originalNotes, timeline, 480, 9));
    const first = raw.tracks[0];
    if (!first) throw new Error('Missing track');
    first.unshift(
      { type: 'controller', deltaTime: 0, channel: 9, controllerType: 7, value: 80 },
      { type: 'programChange', deltaTime: 0, channel: 9, programNumber: 2 },
    );
    raw.tracks.push([
      { type: 'noteOn', deltaTime: 0, channel: 0, noteNumber: 60, velocity: 70 },
      { type: 'noteOff', deltaTime: 480, channel: 0, noteNumber: 60, velocity: 0 },
      { type: 'endOfTrack', deltaTime: 0, meta: true },
    ]);
    raw.header.format = 1;
    raw.header.numTracks = 2;
    const original = Buffer.from(writeMidi(raw));
    writeFileSync(inputPath, original);
    const replacement = [{ pitch: 38, beat: 0, length: 0.125, velocity: 127 }];
    const replacementParts = [{ piece: 'snare', beat: 0, length: 0.125, velocity: 127 }];
    const input = {
      operation: 'replace-range',
      inputPath,
      outputPath,
      expectedSha256: digest(original),
      trackIndex: 0,
      channel: 10,
      replaceRange: { startBeat: 0, endBeat: 1 },
      map: 'ezdrummer-3',
      notes: replacementParts,
      grid,
    };
    const result = await run('drums_write_midi', input);
    const written = z.object({ backup: z.string(), ok: z.literal(true) }).parse(result);
    expect(readFileSync(inputPath)).toEqual(original);
    expect(readFileSync(written.backup)).toEqual(original);
    const inspected = inspectMidi(readFileSync(outputPath));
    expect(inspected.tracks[0]?.notes).toEqual([
      { ...replacement[0], channel: 10 },
      { ...originalNotes[1], channel: 10 },
    ]);
    expect(inspected.tracks[0]?.otherEvents).toEqual(['controller', 'programChange']);
    expect(inspected.midi.tracks[1]).toEqual(parseMidi(original).tracks[1]);
    expect(inspected.timeline).toEqual(inspectMidi(original).timeline);
    await expect(
      run('drums_write_midi', { ...input, outputPath: join(dir, 'stale.mid'), expectedSha256: '0'.repeat(64) }),
    ).rejects.toMatchObject({ code: 'NEEDS_INPUT' });
  });

  it('preserves an outside note ending at the edit start and refuses notes crossing the range', () => {
    const source = encodeNotes([{ pitch: 36, beat: 0, length: 1, velocity: 127 }], timeline, 480, 9);
    const output = replaceNotes(source, 0, 9, 1, 2, [{ pitch: 36, beat: 1, length: 0.125, velocity: 127 }]);
    expect(inspectMidi(output).tracks[0]?.notes).toHaveLength(2);
    expect(() => replaceNotes(source, 0, 9, 0.5, 2, [])).toThrow(/crosses/);
    expect(() => replaceNotes(source, 0, 9, 0, 1, [{ pitch: 36, beat: 1, length: 1, velocity: 127 }])).toThrow(/fit entirely/);
  });
});
