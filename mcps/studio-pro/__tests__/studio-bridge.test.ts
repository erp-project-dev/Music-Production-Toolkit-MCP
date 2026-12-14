import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { BridgeClient } from '../client/bridge.client.ts';
import { MODEL_ID, settingsFile } from '../setup/device-list.ts';
import { install } from '../setup/installer.ts';
import { fenderTools } from '../tools/index.ts';
import type { StepReport } from '../types/step.interface.ts';
import { BRIDGE_OPS } from '../utils/bridge-ops.util.ts';

import { type FakeStudioOptions, fakeStudio } from './helpers/fake-studio.ts';

/** A Studio Pro profile with the bridge installed and registered (fender_status checks it). */
function readyProfile(): string {
  const profile = mkdtempSync(join(tmpdir(), 'mpm-profile-'));
  install(profile, join(profile, 'mailbox'));
  writeFileSync(settingsFile(profile), `<MusicDeviceDescription><UID x:id="modelID" uid="${MODEL_ID}"/></MusicDeviceDescription>`);
  return profile;
}
process.env.MPM_STUDIO_PROFILE = readyProfile();

let studio: ReturnType<typeof fakeStudio>;
let client: BridgeClient;
let tools: Record<string, (args: unknown) => Promise<unknown>>;

/** Runs a tool by name (fails the test if it does not exist). */
async function tool(name: string, args: Record<string, unknown> = {}): Promise<unknown> {
  const run = tools[name];
  if (!run) throw new Error(`no tool ${name}`);
  return run(args);
}
const report = async (name: string, args: Record<string, unknown>) => (await tool(name, args)) as StepReport;

interface LayoutResult {
  ok: boolean;
  created: number;
  folders: { name: string; ok: boolean; tracks: string[] }[];
  buses: { name: string; ok: boolean; tracks: string[] }[];
}
/** Preview, then confirm with its code: the only way fender_create_tracks creates. */
async function create(args: Record<string, unknown>): Promise<LayoutResult> {
  const preview = (await tool('fender_create_tracks', args)) as { confirm: string };
  return (await tool('fender_create_tracks', { ...args, confirm: preview.confirm })) as LayoutResult;
}
const layout = (tracks: Record<string, unknown>[]) => create({ tracks });

function setup(opts: FakeStudioOptions = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'mpm-studio-'));
  studio = fakeStudio(dir, opts);
  client = new BridgeClient({ dir, ring: studio.ring, pollMs: 1, timeoutMs: 1000 });
  tools = Object.fromEntries(fenderTools(client).map((t) => [t.name, t.run]));
}
const byName = (name: string) => studio.tracks.find((t) => t.name === name);

beforeEach(() => setup());

describe('song settings', () => {
  it('sets fractional BPM and reports the value read back from the DAW', async () => {
    await expect(tool('fender_set_tempo', { bpm: 137.5 })).resolves.toEqual({ before: 120, after: 137.5 });
    expect(studio.tempo).toBe(137.5);
  });

  it('refuses missing or invalid inputs before calling the bridge', async () => {
    const calls = vi.spyOn(client, 'call');
    for (const args of [{}, { bpm: 0 }, { bpm: -10 }, { bpm: Infinity }]) {
      await expect(tool('fender_set_tempo', args)).rejects.toBeInstanceOf(z.ZodError);
    }
    expect(calls).not.toHaveBeenCalled();
  });

  it('checks the live song and host capabilities before making changes', async () => {
    for (const opts of [{ songOpen: false }, { tempoParam: false }, { ignoreTempoWrites: true }]) {
      setup(opts);
      await expect(tool('fender_set_tempo', { bpm: 140 })).rejects.toMatchObject({ code: 'DAW_REJECTED' });
      expect(studio.tempo).toBe(120);
    }
  });

  it('guards bridge operations too, including the live BPM range', async () => {
    await expect(client.call('setTempo', { bpm: 500 })).rejects.toMatchObject({ code: 'DAW_REJECTED' });
    expect(studio.tempo).toBe(120);
  });
});

describe('bridge scripts (compiled) inside a fake Studio Pro', () => {
  it('publishes status with the registered ops', () => {
    const s = client.status();
    if (!s.loaded) throw new Error(s.reason);
    expect(s.ops).not.toContain('setColor');
    expect(s.ops).toEqual(
      expect.arrayContaining([
        'ping',
        'song',
        'listTracks',
        'addTrack',
        'addInstrumentTrack',
        'setName',
        'setPan',
        'moveToFolder',
        'addBus',
        'routeToBus',
      ]),
    );
  });

  it('answers ping and refuses ops the installed bridge does not have, before sending', async () => {
    await expect(client.call('ping')).resolves.toMatchObject({ pong: true });
    await expect(client.call('nope')).rejects.toMatchObject({
      code: 'NEEDS_INPUT',
      message: expect.stringContaining('older than this server'),
    });
  });

  it('BRIDGE_OPS lists exactly the ops the bridge registers', () => {
    const s = client.status();
    if (!s.loaded) throw new Error(s.reason);
    expect([...s.ops].sort()).toEqual([...BRIDGE_OPS].sort());
  });

  it('fender_status reports the open song', async () => {
    await expect(tool('fender_status')).resolves.toMatchObject({ reachable: true, song: { open: true, title: 'Fake Song' } });
  });

  it('fender_status offers the install command when the bridge is missing, and runs nothing', async () => {
    const ready = process.env.MPM_STUDIO_PROFILE;
    process.env.MPM_STUDIO_PROFILE = mkdtempSync(join(tmpdir(), 'mpm-empty-'));
    try {
      await expect(tool('fender_status')).resolves.toMatchObject({
        reachable: false,
        setup: { command: expect.stringContaining('server.ts" install') },
      });
    } finally {
      process.env.MPM_STUDIO_PROFILE = ready;
    }
  });

  it('lays out a pair: names, hard pan, folder and bus per instrument-role', async () => {
    const r = await layout([
      { instrument: 'drums', type: 'instrument' },
      { instrument: 'guitar', role: 'riff', side: 'left', type: 'audio-mono' },
      { instrument: 'guitar', role: 'riff', side: 'right', type: 'audio-mono' },
    ]);
    expect(r).toMatchObject({ ok: true, created: 3 });
    expect(byName('drums')).toMatchObject({ mediaType: 'Music', folder: null, output: null });
    expect(byName('guitar-riff-left')).toMatchObject({ stereo: false, folder: 'guitar-riff', pan: 0, output: 'bus-guitar-riff' });
    expect(byName('guitar-riff-right')).toMatchObject({ folder: 'guitar-riff', pan: 1, output: 'bus-guitar-riff' });
    expect(studio.tracks.some((t) => t.isFolder && t.name === 'guitar-riff')).toBe(true);
    expect(studio.buses.map((b) => b.name)).toEqual(['bus-guitar-riff']);
  });

  it('uses the folder base colour without issuing colour writes, including legacy inputs', async () => {
    studio.addTrack({ name: 'guitar-riff', mediaType: null, isFolder: 1, color: 0xff123456 | 0 });
    const calls = vi.spyOn(client, 'call');
    const r = await layout([
      { instrument: 'guitar', role: 'riff', side: 'left', type: 'audio-mono', color: '#ff0000' },
      { instrument: 'guitar', role: 'riff', side: 'right', type: 'audio-mono' },
    ]);
    expect(r.ok).toBe(true);
    expect(byName('guitar-riff-left')?.folder).toBe('guitar-riff');
    expect(byName('guitar-riff-right')?.folder).toBe('guitar-riff');
    expect(byName('guitar-riff')?.color).toBe(0xff123456 | 0);
    await tool('fender_update_track', { track: 'guitar-riff-left', color: '#00ff00', pan: -30 });
    expect(calls.mock.calls.some(([op]) => op === 'setColor')).toBe(false);
    const definitions = fenderTools(client);
    expect(definitions.find((t) => t.name === 'fender_update_track')?.input).not.toHaveProperty('color');
  });

  it('creates an empty MIDI track with its name, though it has no mixer channel', async () => {
    const r = await layout([{ instrument: 'bass', type: 'instrument' }]);
    expect(r).toMatchObject({ ok: true, created: 1 });
    expect(studio.tracks).toMatchObject([{ name: 'bass', mediaType: 'Music' }]);
  });

  it('lays groups out in order (drums, bass, synth, guitar, vocal) whatever the request order', async () => {
    await layout([
      { instrument: 'vocal', role: 'lead', type: 'audio-mono' },
      { instrument: 'guitar', role: 'lead', type: 'audio-mono' },
      { instrument: 'bass', type: 'instrument' },
      { instrument: 'synth', role: 'pad', type: 'audio-stereo' },
      { instrument: 'drums', type: 'instrument' },
    ]);
    expect(studio.tracks.filter((t) => !t.isFolder).map((t) => t.name)).toEqual([
      'drums',
      'bass',
      'synth-pad',
      'guitar-lead',
      'vocal-lead',
    ]);
    expect(studio.tracks.filter((t) => t.isFolder).map((t) => t.name)).toEqual(['synth-pad', 'guitar-lead', 'vocal-lead']);
  });

  it('adds to an existing layout: reuses folder and bus, numbers on', async () => {
    await layout([
      { instrument: 'synth', role: 'pad', type: 'audio-stereo', pan: 0 },
      { instrument: 'synth', role: 'pad', type: 'audio-stereo', pan: 0 },
    ]);
    const again = [{ instrument: 'synth', role: 'pad', type: 'audio-stereo', pan: 0 }];
    // Re-sending would duplicate: refused unless the user asked for more synth-pad.
    await expect(layout(again)).rejects.toMatchObject({ code: 'NEEDS_INPUT', message: expect.stringContaining('synth-pad already has 2') });
    const r = await create({ tracks: again, extend: ['synth-pad'] });
    expect(r.ok).toBe(true);
    expect(byName('synth-pad-3')).toMatchObject({ folder: 'synth-pad', output: 'bus-synth-pad' });
    expect(studio.tracks.filter((t) => t.isFolder)).toHaveLength(1);
    expect(studio.buses).toHaveLength(1);
  });

  it('previews first and creates only with the confirm code of that preview', async () => {
    const args = { tracks: [{ instrument: 'bass', type: 'instrument' }] };
    const r = (await tool('fender_create_tracks', args)) as { preview: boolean; created: number; layout: string[]; confirm: string };
    expect(r).toMatchObject({ preview: true, created: 0, layout: ['bass  (instrument)'] });
    expect(studio.tracks).toHaveLength(0);
    await expect(tool('fender_create_tracks', { ...args, confirm: 'nope' })).rejects.toMatchObject({ code: 'NEEDS_INPUT' });
    // A different request does not ride on an earlier approval.
    await expect(
      tool('fender_create_tracks', { tracks: [{ instrument: 'drums', type: 'instrument' }], confirm: r.confirm }),
    ).rejects.toMatchObject({ code: 'NEEDS_INPUT' });
    expect(studio.tracks).toHaveLength(0);
    await expect(tool('fender_create_tracks', { ...args, confirm: r.confirm })).resolves.toMatchObject({ ok: true, created: 1 });
  });

  it('updates name and pan without changing the track colour', async () => {
    studio.addTrack({ name: 'Gtr', color: 0xff123456 | 0 });
    const r = await report('fender_update_track', { track: 'Gtr', name: 'guitar-lead', pan: -50 });
    expect(r.ok).toBe(true);
    expect(r.steps.map((s) => s.step)).toEqual(['name', 'pan']);
    expect(studio.tracks[0]).toMatchObject({ name: 'guitar-lead', color: 0xff123456 | 0, pan: 0.25 });
  });

  it('reports a step Studio Pro cannot do instead of hiding it', async () => {
    setup({ panParam: false });
    studio.addTrack({ name: 'keys' });
    const r = await report('fender_update_track', { track: 'keys', pan: 20 });
    expect(r.ok).toBe(false);
    expect(r.steps).toMatchObject([{ step: 'pan', ok: false }]);
    expect(r.steps[0]?.error).toMatch(/pan is not exposed/);
  });
});

describe('guards: refused before Studio Pro is touched', () => {
  const snapshot = () => JSON.stringify([studio.tracks, studio.buses]);

  it('rejects invalid arguments (no guessing the type, no free-form names)', async () => {
    await expect(tool('fender_create_tracks', {})).rejects.toMatchObject({ code: 'NEEDS_INPUT' });
    await expect(layout([{ instrument: 'guitar' }])).rejects.toBeInstanceOf(z.ZodError);
    await expect(layout([{ instrument: 'Guitar', type: 'audio-mono' }])).rejects.toBeInstanceOf(z.ZodError);
    await expect(tool('fender_update_track', { track: 'X', name: 'Gtr L' })).rejects.toBeInstanceOf(z.ZodError);
    expect(studio.tracks).toEqual([]);
  });

  it('needs pan or side for tracks that share instrument and role; creates nothing', async () => {
    const p = layout([
      { instrument: 'drums', type: 'instrument' },
      { instrument: 'guitar', role: 'lead', type: 'audio-mono' },
      { instrument: 'guitar', role: 'lead', type: 'audio-mono' },
    ]);
    await expect(p).rejects.toMatchObject({ code: 'NEEDS_INPUT', message: expect.stringContaining('guitar-lead-1') });
    expect(studio.tracks).toEqual([]);
  });

  it('refuses a name already in the song', async () => {
    studio.addTrack({ name: 'bass' });
    const before = snapshot();
    await expect(layout([{ instrument: 'bass', type: 'instrument' }])).rejects.toMatchObject({
      code: 'NEEDS_INPUT',
      message: expect.stringContaining('bass already has 1 track'),
    });
    expect(snapshot()).toBe(before);
  });

  it('refuses ambiguous tracks and renames onto a used name', async () => {
    studio.addTrack({ name: 'gtr' });
    studio.addTrack({ name: 'gtr' });
    studio.addTrack({ name: 'keys' });
    await expect(tool('fender_update_track', { track: 'gtr', pan: 0 })).rejects.toMatchObject({ code: 'AMBIGUOUS' });
    await expect(tool('fender_update_track', { track: 'keys', name: 'gtr' })).rejects.toMatchObject({ code: 'ALREADY_EXISTS' });
    await expect(tool('fender_update_track', { track: 'ghost', pan: 0 })).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});

describe('collapsed folders', () => {
  it('still sees the tracks inside them (guards, numbering)', async () => {
    await layout([
      { instrument: 'guitar', role: 'lead', type: 'audio-mono', pan: 0 },
      { instrument: 'guitar', role: 'lead', type: 'audio-mono', pan: 0 },
    ]);
    studio.collapse('guitar-lead');
    await expect(
      create({ tracks: [{ instrument: 'guitar', role: 'lead', type: 'audio-mono', pan: 0 }], extend: ['guitar-lead'] }),
    ).resolves.toMatchObject({ ok: true });
    expect(studio.tracks.filter((t) => !t.isFolder).map((t) => t.name)).toEqual(['guitar-lead-1', 'guitar-lead-2', 'guitar-lead-3']);
  });
});
