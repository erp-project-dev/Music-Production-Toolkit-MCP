import { describe, expect, it } from 'vitest';

import { suno } from '../index.ts';
import { parseBlock, sunoTag } from '../utils/prompt.util.ts';

const tool = (name: string) => {
  const t = suno()
    .tools()
    .find((x) => x.name === name);
  if (!t) throw new Error(`missing ${name}`);
  return t;
};
const lyrics = '[Verse I]\nCerré la puerta sin luz\n\n[Coro]\nSombras del ayer en mí';

describe('suno', () => {
  it('asks the model first and gives the limits', async () => {
    const map = await tool('suno_map').run({});
    expect(JSON.stringify(map)).toMatch(/Which Suno model/);
    expect(map).toMatchObject({ limits: { v4: { style: 200 } } });
  });

  it('names sections as Suno tags', () => {
    expect(['Verse I', 'verso 2', 'Coro', 'pre-chorus', 'Guitar Solo'].map(sunoTag)).toEqual([
      'Verse 1',
      'Verse 2',
      'Chorus',
      'Pre-Chorus',
      'Guitar Solo',
    ]);
    expect(() => parseBlock('no label')).toThrow(/\[Label\]/);
  });

  it('puts the instrumental parts of the structure between the lyrics', async () => {
    const r = await tool('suno_prompt').run({
      model: 'v5',
      title: 'Sombras del ayer',
      style: 'progressive neoclassical metal, tenor male vocals',
      lyrics,
      structure: [
        { name: 'Intro' },
        { name: 'Verse' },
        { name: 'Chorus', cue: 'powerful' },
        { name: 'Guitar Solo', cue: 'harmonic minor shred' },
      ],
      instrumental: false,
    });
    expect(r).toMatchObject({
      ok: true,
      fields: {
        lyrics:
          '[Intro]\n\n[Verse 1]\nCerré la puerta sin luz\n\n[Chorus: powerful]\nSombras del ayer en mí\n\n[Guitar Solo: harmonic minor shred]',
      },
      warnings: [],
    });
  });

  it('refuses what the model does not take', async () => {
    const r = await tool('suno_prompt').run({
      model: 'v4',
      title: 't',
      style: 'x'.repeat(201),
      exclude: 'pop',
      lyrics,
      instrumental: false,
    });
    expect(r).toMatchObject({
      ok: false,
      errors: ['Suno v4 has no field for styles to exclude.', 'style: 201/200 characters.'],
    });
  });

  it('needs the model: no default', () => {
    expect(() => tool('suno_prompt').run({ title: 't', style: 's', lyrics, instrumental: false })).toThrow();
  });
});
