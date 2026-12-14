import { describe, expect, it } from 'vitest';

import { audioAnalysis } from '../index.ts';
import { snap, toBeat, velocityOf } from '../utils/beats.util.ts';

describe('audio-analysis', () => {
  it('is an analyzer with one tool', () => {
    const p = audioAnalysis();
    expect(p.kind).toBe('analyzer');
    expect(p.tools().map((t) => t.name)).toEqual(['audio_analyze']);
  });
});

describe('seconds to the song grid', () => {
  it('places seconds on song beats from where the audio starts, minus its pre-roll', () => {
    expect(toBeat(1, { startBeat: 4, offsetSeconds: 0, bpm: 120 })).toBe(6);
    expect(toBeat(1.5, { startBeat: 0, offsetSeconds: 0.5, bpm: 120 })).toBe(2);
  });
  it('snaps to the grid without float noise', () => {
    expect(snap(1.13, 0.25)).toBe(1.25);
    expect(snap(0.7, 0.1)).toBe(0.7);
  });
  it('maps strength to a playable velocity', () => {
    expect(velocityOf(0)).toBe(30);
    expect(velocityOf(1)).toBe(127);
    expect(velocityOf(5)).toBe(127);
  });
});

describe('audio_analyze guards (nothing runs until the user decided the timing)', () => {
  const run = (input: Record<string, unknown>) => {
    const tool = audioAnalysis().tools()[0];
    if (!tool) throw new Error('no tool');
    return tool.run(input);
  };
  const timing = { bpm: 120, startBeat: 0, grid: 0.25 };

  it('needs bpm, startBeat and grid: no defaults', async () => {
    await expect(async () => run({ instrument: 'bass', file: '/a.wav' })).rejects.toThrow(/bpm/);
  });
  it('needs exactly one source', async () => {
    await expect(run({ instrument: 'drums', ...timing, beatsPerBar: 4, complete: false })).rejects.toMatchObject({ code: 'NEEDS_INPUT' });
    await expect(
      run({ instrument: 'drums', ...timing, beatsPerBar: 4, complete: false, file: '/a.wav', stems: { kick: '/k.wav' } }),
    ).rejects.toMatchObject({ code: 'NEEDS_INPUT' });
  });
  it('stems are for drums only', async () => {
    await expect(run({ instrument: 'bass', ...timing, stems: { kick: '/k.wav' } })).rejects.toMatchObject({ code: 'INVALID_INPUT' });
  });
  it('drums ask for beatsPerBar and whether to complete', async () => {
    await expect(run({ instrument: 'drums', ...timing, file: '/a.wav' })).rejects.toMatchObject({ code: 'NEEDS_INPUT' });
  });
  it('reads only absolute, existing audio files', async () => {
    await expect(run({ instrument: 'bass', ...timing, file: 'a.wav' })).rejects.toMatchObject({ code: 'INVALID_INPUT' });
    await expect(run({ instrument: 'bass', ...timing, file: '/a.mp3' })).rejects.toMatchObject({ code: 'NOT_SUPPORTED' });
    await expect(run({ instrument: 'bass', ...timing, file: '/nowhere/a.wav' })).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
