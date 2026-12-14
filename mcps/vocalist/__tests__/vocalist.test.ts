import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { readMidi } from '@mpm/core/midi/midi-file.util.ts';

import { vocalist } from '../index.ts';

const grid = { division: 16, triplet: false };
const timeline = { tempos: [{ beat: 0, bpm: 100 }], meters: [{ beat: 0, numerator: 4, denominator: 4 }] };
const note = (pitch: number, beat: number, length = 1) => ({ pitch, beat, length, velocity: 90 });
const tool = (name: string) => {
  const t = vocalist()
    .tools()
    .find((x) => x.name === name);
  if (!t) throw new Error(`missing ${name}`);
  return t;
};

describe('vocalist', () => {
  it('tells the AI what to ask and the voices', async () => {
    const map = await tool('vocal_map').run({});
    expect(map).toMatchObject({ voices: expect.arrayContaining([expect.objectContaining({ type: 'tenor' })]) });
    expect(JSON.stringify(map)).toMatch(/Who sings it/);
  });

  it('needs the voice: no default', async () => {
    await expect(async () => tool('vocal_validate_midi').run({ part: 'lead', notes: [note(55, 0)], grid })).rejects.toThrow();
  });

  it('writes a validated lead and nothing when the voice cannot sing it', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'mpm-vocal-'));
    const base = { operation: 'create', channel: 1, ppq: 960, timeline, grid, part: 'lead', voice: { type: 'baritone' } };
    const ok = join(dir, 'lead.mid');
    await expect(tool('vocal_write_midi').run({ ...base, outputPath: ok, notes: [note(52, 0), note(55, 1)] })).resolves.toMatchObject({
      ok: true,
      written: true,
    });
    expect(readMidi(ok).tracks[0]?.notes.map((n) => n.pitch)).toEqual([52, 55]);
    const bad = join(dir, 'bad.mid');
    await expect(tool('vocal_write_midi').run({ ...base, outputPath: bad, notes: [note(84, 0)] })).resolves.toMatchObject({
      ok: false,
      written: false,
    });
    expect(existsSync(bad)).toBe(false);
  });
});
