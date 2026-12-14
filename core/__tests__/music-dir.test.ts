import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { newMidiPath } from '../files/music-dir.util.ts';

describe('default folder for new MIDI files', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mpm-music-'));

  it('uses <dir>/<mcp>/<name>.mid and never an existing file', () => {
    expect(newMidiPath('ezbass', 'Verse Groove!', dir)).toBe(join(dir, 'ezbass', 'verse-groove.mid'));
    mkdirSync(join(dir, 'ezbass'));
    writeFileSync(join(dir, 'ezbass', 'verse-groove.mid'), '');
    expect(newMidiPath('ezbass', 'verse groove', dir)).toBe(join(dir, 'ezbass', 'verse-groove-2.mid'));
  });

  it('names the file after the MCP and the time when no name is given', () => {
    expect(newMidiPath('keyboardist', undefined, dir, new Date('2026-12-14T21:05:09Z'))).toBe(
      join(dir, 'keyboardist', 'keyboardist-2026-12-14-210509.mid'),
    );
  });
});
