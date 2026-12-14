// fender_read_midi / fender_write_midi on the compiled Studio Pro task (fake host).

import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { BridgeClient } from '../client/bridge.client.ts';
import { FenderMidiClient } from '../client/midi.client.ts';
import { readLiveMidiSchema } from '../client/midi.schema.ts';
import { fenderTools } from '../tools/index.ts';

import { FakeMidiNote, FakeMidiPart, type FakeStudioOptions, fakeStudio } from './helpers/fake-studio.ts';

const kick = (beat: number) => ({ pitch: 36, beat, length: 0.125, velocity: 127 });

describe('live MIDI through the compiled Fender task', () => {
  let studio: ReturnType<typeof fakeStudio>;
  let bridge: BridgeClient;
  let host: FenderMidiClient;
  let dir: string;
  function setup(opts: FakeStudioOptions = {}) {
    dir = mkdtempSync(join(tmpdir(), 'mpm-live-midi-'));
    studio = fakeStudio(dir, opts);
    studio.addTrack({ name: 'drums', mediaType: 'Music', midiOutputPort: 'CH 1 - 1 - EZdrummer 3' });
    bridge = new BridgeClient({ dir, ring: studio.ring, pollMs: 1, timeoutMs: 1000 });
    host = new FenderMidiClient(bridge, dir);
  }
  const track = () => {
    const t = studio.tracks.find((t) => t.name === 'drums');
    if (!t) throw new Error('missing fixture track');
    return t;
  };
  function seedPart(name = 'verse', start = 8, end = 16, notes = [kick(8)]) {
    const part = new FakeMidiPart(name, start, end);
    part.notes = notes.map((n) =>
      Object.assign(new FakeMidiNote(), { pitch: n.pitch, beat: n.beat, length: n.length, velocity: n.velocity / 127, parent: part }),
    );
    (track().midiParts ??= []).push(part);
    return part;
  }
  async function run(name: string, input: Record<string, unknown>): Promise<unknown> {
    const tool = fenderTools(bridge).find((t) => t.name === name);
    if (!tool) throw new Error('missing live MIDI tool');
    return tool.run(input);
  }
  async function write(input: Record<string, unknown>) {
    const snapshot = await host.read('drums');
    return run('fender_write_midi', { track: 'drums', expectedRevision: snapshot.revision, ...input });
  }
  beforeEach(() => setup());

  it('reads empty MIDI parts and notes in collapsed-folder tracks without relying on selection', async () => {
    const part = seedPart();
    seedPart('empty', 16, 24, []);
    track().folder = 'drum-folder';
    studio.collapse('drum-folder');
    await expect(run('fender_read_midi', { track: 'drums' })).resolves.toMatchObject({
      state: {
        outputPort: 'CH 1 - 1 - EZdrummer 3',
        parts: [
          { part: 1, name: 'verse', startBeat: 8, notes: [{ ...kick(8), muted: false }] },
          { part: 2, name: 'empty', notes: [] },
        ],
      },
    });
    expect(part.notes).toHaveLength(1);
  });

  it('creates an empty part, then writes notes directly into it using absolute song beats', async () => {
    await expect(write({ operation: 'create-part', startBeat: 8, endBeat: 16, notes: [] })).resolves.toMatchObject({
      ok: true,
      confirmed: true,
      written: true,
      liveDawEdited: true,
    });
    const part = track().midiParts?.[0];
    expect(part?.notes).toEqual([]);
    await expect(
      write({
        operation: 'add-notes',
        part: 1,
        startBeat: 8,
        endBeat: 16,
        notes: [kick(8.125), { pitch: 38, beat: 9, length: 0.125, velocity: 127 }],
      }),
    ).resolves.toMatchObject({ ok: true, confirmed: true, after: { state: { parts: [{ notes: [{ beat: 8.125 }, { beat: 9 }] }] } } });
    expect(part?.notes.map((n) => n.beat)).toEqual([8.125, 9]);
    expect(studio.tracks).toHaveLength(1);
    expect(track().midiOutputPort).toBe('CH 1 - 1 - EZdrummer 3');
  });

  it('creates a populated part on an existing track without creating a .mid file or changing routing', async () => {
    await expect(
      write({
        operation: 'create-part',
        startBeat: 32,
        endBeat: 48,
        notes: [kick(32), { pitch: 42, beat: 32, length: 0.125, velocity: 90 }],
      }),
    ).resolves.toMatchObject({ ok: true, confirmed: true, soundChecked: false });
    expect(track().midiParts?.[0]?.start).toBe(32);
    expect(track().midiParts?.[0]?.notes.map((n) => [n.pitch, n.beat])).toEqual([
      [36, 32],
      [42, 32],
    ]);
    expect(readdirSync(dir).some((f) => f.endsWith('.mid'))).toBe(false);
  });

  it('keeps exact triplet positions and can explicitly clear an existing range', async () => {
    await expect(
      write({
        operation: 'create-part',
        startBeat: 8,
        endBeat: 16,
        notes: [{ pitch: 36, beat: 8 + 1 / 3, length: 1 / 3, velocity: 127 }],
      }),
    ).resolves.toMatchObject({ ok: true, confirmed: true });
    expect(track().midiParts?.[0]?.notes[0]?.beat).toBeCloseTo(8 + 1 / 3, 10);
    await expect(write({ operation: 'replace-range', part: 1, startBeat: 8, endBeat: 16, notes: [] })).resolves.toMatchObject({
      ok: true,
      confirmed: true,
    });
    expect(track().midiParts?.[0]?.notes).toEqual([]);
  });

  it('backs up before replacing only the chosen part/range and preserves other notes/mute states/channels', async () => {
    const part = seedPart('verse', 8, 16, [kick(8), kick(11)]);
    const untouched = part.notes[1];
    if (!untouched) throw new Error('missing note');
    untouched.isMuted = true;
    untouched.channel = 3;
    untouched.velocity = 0.4567;
    seedPart('later', 24, 32, [kick(24)]);
    const result = await write({
      operation: 'replace-range',
      part: 1,
      startBeat: 8,
      endBeat: 10,
      notes: [{ pitch: 38, beat: 9, length: 0.125, velocity: 127 }],
    });
    expect(result).toMatchObject({ ok: true, confirmed: true });
    const backup = readdirSync(dir).find((f) => f.startsWith('midi-backup-'));
    if (!backup) throw new Error('missing recovery snapshot');
    const recovery: unknown = JSON.parse(readFileSync(join(dir, backup), 'utf8').replace(/^﻿/, ''));
    expect(recovery).toMatchObject({ stateJson: expect.stringContaining('0.4567') });
    const after = await host.read('drums');
    expect(after.state.parts[0]?.notes).toMatchObject([
      { pitch: 38, beat: 9 },
      { pitch: 36, beat: 11, muted: true, channel: 3, hostVelocity: 0.4567 },
    ]);
    expect(after.state.parts[1]?.notes[0]?.beat).toBe(24);
  });

  it('previews without creating parts, notes or backup files', async () => {
    await expect(write({ operation: 'create-part', startBeat: 0, endBeat: 8, notes: [kick(0)], dryRun: true })).resolves.toMatchObject({
      ok: true,
      confirmed: false,
      dryRun: true,
      written: false,
      backup: null,
    });
    expect(track().midiParts ?? []).toEqual([]);
    expect(readdirSync(dir).filter((f) => f.startsWith('midi-backup-'))).toEqual([]);
  });

  it('refuses stale revisions after manual note/routing changes', async () => {
    seedPart();
    const before = await host.read('drums');
    track().midiOutputPort = 'CH 1 - 2 - Other Instrument';
    await expect(
      run('fender_write_midi', {
        track: 'drums',
        expectedRevision: before.revision,
        operation: 'add-notes',
        part: 1,
        startBeat: 8,
        endBeat: 16,
        notes: [kick(9)],
      }),
    ).rejects.toMatchObject({ code: 'NEEDS_INPUT' });
    expect(track().midiParts?.[0]?.notes).toHaveLength(1);
  });

  it('guards the device/task against races after Node preflight too', async () => {
    seedPart();
    const raw = await bridge.call('readMidi', { track: 'drums' }, readLiveMidiSchema);
    track().midiOutputPort = 'changed';
    await expect(
      bridge.call('writeMidi', {
        songId: raw.song.id,
        expectedState: raw.data.stateJson,
        track: 'drums',
        operation: 'replace-range',
        part: 1,
        startBeat: 8,
        endBeat: 16,
        notes: [],
        dryRun: false,
      }),
    ).rejects.toMatchObject({ code: 'DAW_REJECTED' });
    expect(track().midiParts?.[0]?.notes).toHaveLength(1);
  });

  it('refuses missing/ambiguous/audio tracks instead of using the selected track', async () => {
    await expect(host.read('missing')).rejects.toMatchObject({ code: 'DAW_REJECTED' });
    studio.addTrack({ name: 'audio', mediaType: 'Audio' });
    await expect(host.read('audio')).rejects.toMatchObject({ code: 'DAW_REJECTED' });
    studio.addTrack({ name: 'drums', mediaType: 'Music' });
    await expect(host.read('drums')).rejects.toMatchObject({ code: 'DAW_REJECTED' });
  });

  it('reports float positions rounded, so the bar the user means matches the part', async () => {
    seedPart('verse', 0, 191.99999999999997, [kick(0)]);
    const read = await host.read('drums');
    expect(read.state.parts[0]).toMatchObject({ startBeat: 0, endBeat: 192 });
    const r = await write({ operation: 'add-notes', part: 1, startBeat: 0, endBeat: 192, notes: [kick(100)] });
    expect(r).toMatchObject({ written: true });
  });

  it('reads the track inside a folder of the same name, not the folder', async () => {
    studio.addTrack({ name: 'vocal-melody', mediaType: 'Music', isFolder: 1 });
    studio.addTrack({ name: 'vocal-melody', mediaType: 'Music', folder: 'vocal-melody' });
    await expect(host.read('vocal-melody')).resolves.toMatchObject({ state: { track: 'vocal-melody' } });
  });

  it('rejects overlapping parts, out-of-part ranges, crossing notes and unsafe part forms', async () => {
    const part = seedPart('verse', 8, 16, [{ ...kick(8), length: 2 }]);
    await expect(write({ operation: 'create-part', startBeat: 8, endBeat: 16, notes: [] })).rejects.toMatchObject({
      code: 'ALREADY_EXISTS',
    });
    await expect(write({ operation: 'add-notes', part: 1, startBeat: 0, endBeat: 1, notes: [kick(0)] })).rejects.toMatchObject({
      code: 'INVALID_INPUT',
    });
    await expect(write({ operation: 'replace-range', part: 1, startBeat: 9, endBeat: 16, notes: [] })).rejects.toMatchObject({
      code: 'NEEDS_INPUT',
    });
    part.loopEnabled = true;
    await expect(write({ operation: 'add-notes', part: 1, startBeat: 8, endBeat: 16, notes: [kick(12)] })).rejects.toMatchObject({
      code: 'NOT_SUPPORTED',
    });
  });

  it('writes into a trimmed (offset) part at the real song beats read_track reports', async () => {
    const part = seedPart('verse', 8, 16, [{ ...kick(8), length: 2 }]);
    part.offset = -61.5;
    const r = await write({ operation: 'add-notes', part: 1, startBeat: 8, endBeat: 16, notes: [kick(12)] });
    expect(r).toMatchObject({ ok: true, written: true });
    expect(
      track()
        .midiParts?.[0]?.notes.map((n) => n.beat)
        .sort((a, b) => a - b),
    ).toEqual([8, 12]);
    expect(part.offset).toBe(-61.5);
  });

  it('requires verified backup storage and stopped transport before changing any notes', async () => {
    setup({ failMidiBackup: true });
    seedPart();
    await expect(write({ operation: 'replace-range', part: 1, startBeat: 8, endBeat: 16, notes: [] })).rejects.toMatchObject({
      code: 'DAW_REJECTED',
    });
    expect(track().midiParts?.[0]?.notes).toHaveLength(1);
    for (const opts of [{ playing: true }, { recording: true }, { songOpen: false }]) {
      setup(opts);
      await expect(host.read('drums')).rejects.toMatchObject({ code: 'DAW_REJECTED' });
    }
  });

  it('prepares every note before touching the song and refuses an incomplete batch', async () => {
    setup({ midiFailAfterNote: 1 });
    await expect(write({ operation: 'create-part', startBeat: 8, endBeat: 16, notes: [kick(8), kick(9)] })).rejects.toMatchObject({
      code: 'DAW_REJECTED',
      message: expect.stringContaining('MIDI was not changed'),
    });
    expect(track().midiParts ?? []).toEqual([]);
    expect(studio.midiTransactions).toEqual([]);
  });

  it('does not claim success when host timing or velocity writes do not stick', async () => {
    for (const opts of [{ midiIgnoreMoves: true }, { midiIgnoreVelocity: true }]) {
      setup(opts);
      await expect(write({ operation: 'create-part', startBeat: 8, endBeat: 16, notes: [kick(9)] })).resolves.toMatchObject({
        ok: false,
        confirmed: false,
        written: false,
      });
      expect(track().midiParts ?? []).toEqual([]);
      expect(studio.midiTransactions).toEqual(['begin', 'cancel']);
    }
  });

  it('sends a complete in-memory performance once and replaces the part in one undo transaction', async () => {
    seedPart('verse', 8, 72);
    const notes = Array.from({ length: 128 }, (_, i) => ({ ...kick(8.125 + i * 0.25), pitch: i % 2 ? 38 : 36 }));
    const apply = vi.spyOn(FenderMidiClient.prototype, 'apply'),
      calls = vi.spyOn(bridge, 'call');
    await expect(write({ operation: 'replace-part', part: 1, startBeat: 8, endBeat: 72, notes })).resolves.toMatchObject({
      ok: true,
      confirmed: true,
      written: true,
    });
    expect(apply).toHaveBeenCalledTimes(1);
    expect(apply.mock.calls[0]?.[0].notes).toEqual(notes);
    expect(calls.mock.calls.filter(([op]) => op === 'writeMidi')).toHaveLength(1);
    expect(studio.midiTransactions).toEqual(['begin', 'commit']);
    expect(track().midiParts?.[0]?.notes).toHaveLength(128);
    expect(track().midiParts?.[0]?.notes.some((n) => n.beat === 8)).toBe(false);
  });

  it('restores the complete original notes if a prepared replacement fails read-back', async () => {
    setup({ midiIgnoreMoves: true });
    seedPart('verse', 8, 16, [{ ...kick(8), velocity: 100 }]);
    const before = await host.read('drums');
    await expect(write({ operation: 'replace-part', part: 1, startBeat: 8, endBeat: 16, notes: [kick(9)] })).resolves.toMatchObject({
      ok: false,
      confirmed: false,
      rolledBack: true,
      mayHaveChanged: false,
      liveDawEdited: false,
    });
    expect((await host.read('drums')).state).toEqual(before.state);
    expect(studio.midiTransactions).toEqual(['begin', 'cancel']);
  });

  it('requires complete part bounds and enabled transaction support for a batch', async () => {
    seedPart();
    await expect(write({ operation: 'replace-part', part: 1, startBeat: 9, endBeat: 16, notes: [] })).rejects.toMatchObject({
      code: 'INVALID_INPUT',
    });
    for (const opts of [{ midiTransactionsUnavailable: true }, { midiJournalDisabled: true }]) {
      setup(opts);
      seedPart();
      await expect(write({ operation: 'replace-part', part: 1, startBeat: 8, endBeat: 16, notes: [kick(9)] })).rejects.toMatchObject({
        code: 'DAW_REJECTED',
      });
      expect(track().midiParts?.[0]?.notes[0]?.beat).toBe(8);
      expect(studio.midiTransactions).toEqual([]);
    }
  });

  it('checks optional host APIs and detaches shared note storage before modifying a part', async () => {
    for (const opts of [{ midiCreatePartUnavailable: true }, { midiMakeIndependentUnavailable: true }, { midiDeleteUnavailable: true }]) {
      setup(opts);
      if (opts.midiCreatePartUnavailable)
        await expect(write({ operation: 'create-part', startBeat: 0, endBeat: 8, notes: [] })).rejects.toMatchObject({
          code: 'DAW_REJECTED',
        });
      else {
        seedPart();
        await expect(write({ operation: 'replace-range', part: 1, startBeat: 8, endBeat: 16, notes: [] })).rejects.toMatchObject({
          code: 'DAW_REJECTED',
        });
        expect(track().midiParts?.[0]?.notes).toHaveLength(1);
      }
    }
    setup();
    const part = seedPart();
    const old = part.notes[0];
    if (!old) throw new Error('missing fixture note');
    old.isMuted = true;
    const sibling = new FakeMidiPart('shared copy', 8, 16);
    sibling.notes = part.notes;
    (track().midiParts ??= []).push(sibling);
    await expect(write({ operation: 'add-notes', part: 1, startBeat: 8, endBeat: 16, notes: [kick(9)] })).resolves.toMatchObject({
      ok: true,
      confirmed: true,
    });
    expect(part.notes).toHaveLength(2);
    expect(sibling.notes).toHaveLength(1);
  });
});
