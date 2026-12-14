import { describe, expect, it } from 'vitest';

import { MpmError } from '@mpm/core/errors/mpm.error.ts';

import { argbToHex, hexToArgb } from '../utils/color.util.ts';

describe('colour conversion', () => {
  it('turns #rrggbb into opaque signed ARGB, as Studio Pro stores it', () => {
    expect(hexToArgb('#BC172D')).toBe(0xff2d17bc | 0); // Studio Pro: ABGR
    expect(hexToArgb('bc172d')).toBe(hexToArgb('#BC172D'));
    expect(hexToArgb('#BC172D')).toBeLessThan(0); // signed 32-bit
  });

  it('round-trips', () => {
    for (const c of ['#000000', '#ffffff', '#bc172d', '#2980b9']) expect(argbToHex(hexToArgb(c))).toBe(c);
  });

  it('rejects anything that is not #rrggbb', () => {
    for (const bad of ['red', '#fff', '#12345g', '']) expect(() => hexToArgb(bad)).toThrow(MpmError);
  });
});
