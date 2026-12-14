import { describe, expect, it } from 'vitest';

import { KEYS_COMPOSITION as c } from '../data/composition.data.ts';

describe('keys composition criteria', () => {
  it('gives a role, principles, every standard section and what to avoid', () => {
    expect(c.role).not.toBe('');
    expect(c.meter).toBe('4/4');
    expect(c.principles.length).toBeGreaterThan(2);
    expect(Object.keys(c.sections)).toEqual(['intro', 'verse', 'pre-chorus', 'chorus', 'bridge', 'solo', 'outro']);
    expect(c.avoid.length).toBeGreaterThan(0);
  });
});
