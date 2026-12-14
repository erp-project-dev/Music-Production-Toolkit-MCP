import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { beforeEach, describe, expect, it } from 'vitest';

import { BridgeClient } from '../client/bridge.client.ts';
import { fenderTools } from '../tools/index.ts';

import { type FakeStudioOptions, fakeStudio } from './helpers/fake-studio.ts';

describe('fender_list_markers through the compiled DAW bridge', () => {
  let studio: ReturnType<typeof fakeStudio>;
  let bridge: BridgeClient;
  function setup(opts: FakeStudioOptions = {}) {
    const dir = mkdtempSync(join(tmpdir(), 'mpm-markers-'));
    studio = fakeStudio(dir, opts);
    bridge = new BridgeClient({ dir, ring: studio.ring, pollMs: 1, timeoutMs: 1000 });
  }
  const list = () => {
    const tool = fenderTools(bridge).find((t) => t.name === 'fender_list_markers');
    if (!tool) throw new Error('missing tool fender_list_markers');
    return tool.run({});
  };
  beforeEach(() => setup());

  it('reads live marker positions and restores the cursor', async () => {
    studio.markers.push({ name: 'a', bar: 2, seconds: 2 }, { name: 'b', bar: 18, seconds: 34 });
    await expect(list()).resolves.toMatchObject({
      complete: true,
      markers: [
        { number: 1, seconds: 2 },
        { number: 2, seconds: 34 },
      ],
    });
    expect(studio.cursor).toBe(3.25);
  });

  it('marks the list incomplete when recall slot 20 is occupied', async () => {
    for (let i = 1; i <= 20; i++) studio.markers.push({ name: `m${i}`, bar: i, seconds: (i - 1) * 2 });
    await expect(list()).resolves.toMatchObject({ complete: false });
    expect(studio.cursor).toBe(3.25);
  });

  it('refuses unsupported or unsafe live states', async () => {
    for (const opts of [
      { songOpen: false },
      { playing: true },
      { recording: true },
      { musicalTimeFormat: false },
      { musicalTimeFormat: false, timeFormatEnum: true },
      { markerRecallCommands: false },
    ]) {
      setup(opts);
      await expect(list()).rejects.toMatchObject({ code: 'DAW_REJECTED' });
      expect(studio.cursor).toBe(3.25);
    }
  });
});
