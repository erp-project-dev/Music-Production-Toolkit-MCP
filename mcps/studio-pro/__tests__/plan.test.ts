import { describe, expect, it } from 'vitest';

import { planLayout } from '../tools/layout/plan.util.ts';
import type { TrackRequest } from '../types/layout.interface.ts';
import type { TrackInfo } from '../types/track.interface.ts';
import { loadExample } from '../utils/example.util.ts';

const song = (...names: string[]): TrackInfo[] =>
  names.map((n, index) => ({
    index,
    name: n.replace(/\/$/, ''),
    mediaType: n.endsWith('/') ? null : 'Audio',
    isFolder: n.endsWith('/'),
    color: null,
  }));
const mono = (instrument: string, role?: string, extra: Partial<TrackRequest> = {}): TrackRequest => ({
  instrument,
  type: 'audio-mono',
  ...(role ? { role } : {}),
  ...extra,
});

describe('planLayout', () => {
  it('names by instrument-role-side, numbers the rest, pans sides hard', () => {
    const { plan, problems } = planLayout(
      [
        mono('guitar', 'riff', { side: 'left' }),
        mono('guitar', 'riff', { side: 'right' }),
        mono('synth', 'pad', { pan: -30 }),
        mono('synth', 'pad', { pan: 30 }),
        mono('bass'),
      ],
      [],
      [],
    );
    expect(problems).toEqual([]);
    expect(plan.tracks.map((t) => [t.name, t.pan])).toEqual([
      ['bass', 0],
      ['synth-pad-1', -30],
      ['synth-pad-2', 30],
      ['guitar-riff-left', -100],
      ['guitar-riff-right', 100],
    ]);
  });

  it('folder per instrument-role, even for one track; a role-less lone track stays loose', () => {
    const { plan } = planLayout(
      [mono('drums'), mono('vocal', 'lead'), mono('vocal', 'backing', { pan: 0 }), mono('vocal', 'backing', { pan: 0 })],
      [],
      [],
    );
    expect(plan.folders.map((f) => [f.name, f.tracks])).toEqual([
      ['vocal-lead', ['vocal-lead']],
      ['vocal-backing', ['vocal-backing-1', 'vocal-backing-2']],
    ]);
    expect(plan.tracks.find((t) => t.name === 'drums')?.folder).toBeNull();
  });

  it('bus per instrument-role with 2+ tracks, none for a lone one', () => {
    const { plan } = planLayout([mono('synth', 'pad', { pan: 0 }), mono('synth', 'pad', { pan: 0 }), mono('synth', 'lead')], [], []);
    expect(plan.buses.map((b) => b.name)).toEqual(['bus-synth-pad']);
    expect(plan.tracks.find((t) => t.name === 'synth-lead')?.bus).toBeNull();
  });

  it('asks for pan instead of guessing it', () => {
    const { problems } = planLayout([mono('guitar', 'lead'), mono('guitar', 'lead'), mono('guitar', 'lead', { pan: 0 })], [], []);
    expect(problems.map((p) => p.code)).toEqual(['NEEDS_INPUT', 'NEEDS_INPUT']);
    expect(problems[0]?.message).toContain('guitar-lead-1');
  });

  it('continues an existing layout: folder, bus and numbers', () => {
    const { plan, problems } = planLayout(
      [mono('synth', 'pad', { pan: 0 })],
      song('synth-pad/', 'synth-pad-1', 'synth-pad-2'),
      ['bus-synth-pad'],
      ['synth-pad'],
    );
    expect(problems).toEqual([]);
    expect(plan.tracks[0]).toMatchObject({ name: 'synth-pad-3', folder: 'synth-pad', bus: 'bus-synth-pad' });
    expect(plan.folders[0]).toMatchObject({ exists: true, existingTracks: ['synth-pad-1', 'synth-pad-2'] });
    expect(plan.buses[0]).toMatchObject({ exists: true });
  });

  it('reports every collision at once', () => {
    const { problems } = planLayout(
      [mono('bass'), mono('keys', 'pad', { side: 'left' }), mono('keys', 'pad', { side: 'left' })],
      song('bass'),
      [],
    );
    expect(problems.map((p) => p.code)).toEqual(['NEEDS_INPUT', 'INVALID_INPUT']); // bass already there; keys-pad-left twice
  });

  it('asks to rename a track that holds the folder name', () => {
    const { problems } = planLayout([mono('bass', 'synth', { side: 'left' })], song('bass-synth'), [], ['bass-synth']);
    expect(problems).toMatchObject([{ code: 'NEEDS_INPUT', message: expect.stringContaining('bass-synth-1') }]);
  });

  it('orders groups: drums, bass, synth, guitar, unknown, vocal last', () => {
    const { plan } = planLayout([mono('vocal'), mono('flute'), mono('guitar'), mono('synth'), mono('bass'), mono('drums')], [], []);
    expect(plan.tracks.map((t) => t.name)).toEqual(['drums', 'bass', 'synth', 'guitar', 'flute', 'vocal']);
  });

  it('keeps the folders of an instrument together, in request order', () => {
    const { plan } = planLayout(
      [
        mono('guitar', 'lead', { pan: 0 }),
        mono('vocal'),
        mono('guitar', 'lead', { pan: 0 }),
        mono('guitar', 'clean', { side: 'left' }),
        mono('guitar', 'clean', { side: 'right' }),
        mono('drums'),
      ],
      [],
      [],
    );
    expect(plan.tracks.map((t) => t.name)).toEqual([
      'drums',
      'guitar-lead-1',
      'guitar-lead-2',
      'guitar-clean-left',
      'guitar-clean-right',
      'vocal',
    ]);
    expect(plan.folders.map((f) => f.name)).toEqual(['guitar-lead', 'guitar-clean']);
  });
});

describe('a song that already has content', () => {
  const existing = song('drums', 'guitar-riff/', 'guitar-riff-left', 'guitar-riff-right', 'vocal-lead/', 'vocal-lead');

  it('refuses a track that would land after what belongs later (synth after vocals)', () => {
    const { problems } = planLayout([mono('synth', 'pad')], existing, []);
    expect(problems).toMatchObject([{ code: 'INVALID_INPUT', message: expect.stringContaining('after vocal-lead') }]);
  });

  it('refuses more of a group already in the song (no silent duplicates)', () => {
    const { problems } = planLayout([mono('guitar', 'riff', { pan: 0 })], existing, []);
    expect(problems).toMatchObject([{ code: 'NEEDS_INPUT', message: expect.stringContaining('guitar-riff already has 2 track(s)') }]);
  });

  it('adds to an existing group, in its folder wherever it is, when the user asked for more', () => {
    const { problems, plan } = planLayout([mono('guitar', 'riff', { pan: 0 })], existing, [], ['guitar-riff']);
    expect(problems).toEqual([]);
    expect(plan.tracks[0]).toMatchObject({ name: 'guitar-riff-1', folder: 'guitar-riff' });
  });

  it('allows what belongs at the end', () => {
    expect(planLayout([mono('vocal', 'backing')], existing, []).problems).toEqual([]);
  });

  it('refuses re-sending a layout already there, and still refuses a used name when extending', () => {
    expect(planLayout([mono('drums')], existing, []).problems.map((p) => p.code)).toEqual(['NEEDS_INPUT']);
    const { problems } = planLayout([mono('guitar', 'riff', { side: 'left' })], existing, [], ['guitar-riff']);
    expect(problems.map((p) => p.code)).toEqual(['ALREADY_EXISTS']);
  });
});

describe('example layout', () => {
  it('is valid and plans on an empty song without problems', () => {
    const { problems, plan } = planLayout(loadExample().tracks, [], []);
    expect(problems).toEqual([]);
    expect(plan.tracks.length).toBeGreaterThan(0);
  });
});
