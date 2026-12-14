import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { readMidi } from '@mpm/core/midi/midi-file.util.ts';

import { PIANO } from '../data/layout.data.ts';
import { keyboardist } from '../index.ts';
import { DEFAULT_HUMANIZE, humanize } from '../utils/humanize.util.ts';
import { validateKeys } from '../utils/validate.util.ts';

const grid = { division: 16, triplet: false };
const timeline = { tempos: [{ beat: 0, bpm: 120 }], meters: [{ beat: 0, numerator: 4, denominator: 4 }] };
const note = (pitch: number, beat = 0, length = 1, velocity = 90) => ({ pitch, beat, length, velocity });
const chord = (beat: number) => [note(48, beat), note(60, beat), note(64, beat), note(67, beat)];
const scratch = () => mkdtempSync(join(tmpdir(), 'mpm-keyboardist-'));
const tool = (name: string) => {
  const t = keyboardist()
    .tools()
    .find((x) => x.name === name);
  if (!t) throw new Error(`missing ${name}`);
  return t;
};

describe('keyboardist validation', () => {
  it('accepts two-hand chords on the grid and refuses range, grid and held repeats', () => {
    expect(validateKeys([...chord(0), ...chord(1)], grid, PIANO)).toMatchObject({
      valid: true,
      summary: { notes: 8, lowest: 'C2', highest: 'G3' },
    });
    const codes = (notes: ReturnType<typeof note>[]) => validateKeys(notes, grid, PIANO).issues.map((i) => i.code);
    expect(codes([note(20)])).toEqual(['OUT_OF_RANGE']);
    expect(codes([note(60, 0.1)])).toEqual(['OFF_GRID']);
    expect(codes([note(60, 0, 2), note(60, 1)])).toEqual(['DUPLICATE']);
    expect(validateKeys([note(60, 0.1)], null, PIANO).valid).toBe(true);
  });

  it('warns when more notes sound than two hands can play', () => {
    const many = Array.from({ length: 11 }, (_, i) => note(48 + i * 2));
    expect(validateKeys(many, grid, PIANO).warnings.join(' ')).toMatch(/two hands/);
  });
});

describe('keyboardist humanizing', () => {
  const part = [...chord(0), ...chord(2)];

  it('moves starts and velocities a little, the same way every time', () => {
    const a = humanize(part, DEFAULT_HUMANIZE, { from: 0 });
    expect(a).toEqual(humanize(part, DEFAULT_HUMANIZE, { from: 0 }));
    expect(a.some((n, i) => n.beat !== part[i]?.beat)).toBe(true);
    for (const [i, n] of a.entries()) {
      const o = part[i];
      if (!o) throw new Error('missing');
      expect(n.pitch).toBe(o.pitch);
      expect(Math.abs(n.beat - o.beat)).toBeLessThanOrEqual(DEFAULT_HUMANIZE.timing + 1e-9);
      expect(Math.abs(n.velocity - o.velocity)).toBeLessThanOrEqual(DEFAULT_HUMANIZE.velocity);
      expect(n.beat).toBeGreaterThanOrEqual(0);
    }
    expect(humanize(part, { ...DEFAULT_HUMANIZE, seed: 2 }, { from: 0 })).not.toEqual(a);
  });

  it('keeps notes inside the edited range', () => {
    for (const n of humanize(chord(4), { ...DEFAULT_HUMANIZE, timing: 0.1 }, { from: 4, to: 8 })) expect(n.beat).toBeGreaterThanOrEqual(4);
    const repeated = [0, 0.25, 0.5, 0.75].map((beat) => ({ pitch: 60, beat: 4 + beat, length: 0.25, velocity: 90 }));
    for (let seed = 1; seed < 40; seed++)
      expect(validateKeys(humanize(repeated, { ...DEFAULT_HUMANIZE, timing: 0.1, seed }, { from: 4, to: 8 }), null, PIANO).issues).toEqual(
        [],
      );
    const last = [{ pitch: 60, beat: 7.75, length: 0.25, velocity: 90 }];
    for (let seed = 1; seed < 40; seed++)
      for (const n of humanize(last, { ...DEFAULT_HUMANIZE, timing: 0.1, seed }, { from: 4, to: 8 }))
        expect(n.beat + n.length).toBeLessThanOrEqual(8 + 1e-9);
  });
});

describe('keyboardist MIDI files', () => {
  it('humanizes by default, quantizes on request, and writes nothing off the grid', async () => {
    const dir = scratch();
    const write = tool('keys_write_midi');
    const base = { operation: 'create', channel: 1, ppq: 960, timeline, grid, notes: chord(0) };
    await expect(write.run({ ...base, outputPath: join(dir, 'h.mid') })).resolves.toMatchObject({ ok: true, feel: 'humanized' });
    const human = readMidi(join(dir, 'h.mid')).tracks[0]?.notes ?? [];
    expect(human.some((n) => n.beat !== 0 || n.velocity !== 90)).toBe(true);
    await expect(write.run({ ...base, outputPath: join(dir, 'q.mid'), feel: 'quantized' })).resolves.toMatchObject({
      ok: true,
      humanize: null,
    });
    expect((readMidi(join(dir, 'q.mid')).tracks[0]?.notes ?? []).every((n) => n.beat === 0 && n.velocity === 90)).toBe(true);
    await expect(write.run({ ...base, outputPath: join(dir, 'bad.mid'), notes: [note(60, 0.1)] })).resolves.toMatchObject({ ok: false });
    expect(existsSync(join(dir, 'bad.mid'))).toBe(false);
  });
});

describe('keyboardist perform', () => {
  it('returns humanized notes inside the range, or quantized on request', async () => {
    const base = { grid, notes: chord(4), startBeat: 4, endBeat: 8 };
    const human = (await tool('keys_perform').run(base)) as { ok: boolean; feel: string; notes: { beat: number }[] };
    expect(human).toMatchObject({ ok: true, feel: 'humanized' });
    expect(human.notes.every((n) => n.beat >= 4 && n.beat < 8)).toBe(true);
    await expect(tool('keys_perform').run({ ...base, feel: 'quantized' })).resolves.toMatchObject({ ok: true, notes: chord(4) });
    await expect(tool('keys_perform').run({ ...base, notes: [note(60, 4.1)] })).resolves.toMatchObject({ ok: false });
  });
});
