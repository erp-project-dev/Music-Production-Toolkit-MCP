import { describe, expect, it } from 'vitest';

import type { RoleHit } from '../types/drum-roles.interface.ts';
import { completeDrums } from '../utils/complete.util.ts';

const hit = (role: RoleHit['role'], beat: number): RoleHit => ({ role, beat, velocity: 100 });
const meters = [{ beat: 0, numerator: 4 }];

describe('completeDrums', () => {
  it('fills the missing eighths of a timekeeper that plays most of them', () => {
    const r = completeDrums(
      [0, 0.5, 1, 2, 2.5, 3, 3.5].map((b) => hit('hihat', b)),
      meters,
    );
    expect(r.added.timekeeper).toBe(1);
    expect(r.hits.find((h) => h.beat === 1.5)).toMatchObject({ role: 'hihat', added: true });
  });
  it('leaves a sparse timekeeper alone', () => {
    expect(completeDrums([hit('hihat', 0), hit('hihat', 2)], meters).added.timekeeper).toBe(0);
  });
  it('after a fill, the next bar starts with kick + crash; a hi-hat there becomes the crash', () => {
    const fill = [2, 2.5, 3, 3.5].map((b) => hit('snare', b));
    const r = completeDrums([...fill, hit('hihat', 4), hit('snare', 5)], meters);
    expect(r.added).toMatchObject({ crash: 1, kick: 1 });
    expect(
      r.hits
        .filter((h) => h.beat === 4)
        .map((h) => h.role)
        .sort(),
    ).toEqual(['crash', 'kick']);
  });
  it('never moves or removes what was heard', () => {
    const heard = [hit('kick', 0), hit('snare', 1)];
    const r = completeDrums(heard, meters);
    expect(r.hits).toEqual(heard);
  });
});
