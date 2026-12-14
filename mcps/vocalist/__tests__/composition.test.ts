import { describe, expect, it } from 'vitest';

import { VOCAL_COMPOSITION } from '../data/composition.data.ts';
import { VOICES } from '../data/voices.data.ts';
import { VOCAL_PARTS, VOICE_TYPES } from '../types/vocal.interface.ts';

describe('vocal composition criteria', () => {
  it.each(VOCAL_PARTS)('%s gives a role, principles, every standard section and what to avoid', (part) => {
    const c = VOCAL_COMPOSITION[part];
    expect(c.role).not.toBe('');
    expect(c.principles.length).toBeGreaterThan(2);
    expect(Object.keys(c.sections)).toEqual(['intro', 'verse', 'pre-chorus', 'chorus', 'bridge', 'solo', 'outro']);
    expect(c.avoid.length).toBeGreaterThan(0);
  });

  it.each(VOICE_TYPES)('%s: comfortable range inside its extremes', (type) => {
    const v = VOICES[type];
    expect(v.extremes.low).toBeLessThanOrEqual(v.comfortable.low);
    expect(v.extremes.high).toBeGreaterThanOrEqual(v.comfortable.high);
    expect(v.comfortable.high - v.comfortable.low).toBeGreaterThanOrEqual(12);
  });
});
