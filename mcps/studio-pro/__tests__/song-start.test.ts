import { describe, expect, it } from 'vitest';

import { songStart } from '../utils/song-start.util.ts';

const param = (value: unknown, text: string | null = null) => ({ value, text });

describe('song start (bar 2)', () => {
  it('is one bar of the time signature after beat 0', () => {
    expect(songStart({ numerator: param(4), denominator: param(4) })).toEqual({ bar: 2, beat: 4 });
    expect(songStart({ numerator: param(3), denominator: param(4) })).toEqual({ bar: 2, beat: 3 });
    expect(songStart({ numerator: param(6), denominator: param(8) })).toEqual({ bar: 2, beat: 3 });
    expect(songStart({ timeSignature: param(null, '7/8') })).toEqual({ bar: 2, beat: 3.5 });
  });

  it('is null when the time signature cannot be read, so the AI asks', () => {
    expect(songStart({})).toBeNull();
    expect(songStart({ timeSignature: param(null, 'odd') })).toBeNull();
  });
});
