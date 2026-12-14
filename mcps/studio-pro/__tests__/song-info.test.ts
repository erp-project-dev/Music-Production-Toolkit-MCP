import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { describe, expect, it } from 'vitest';

import { readSongInfoTool } from '../tools/song-info/read-song-info.tool.ts';
import { readSongInfo, writeSongInfo } from '../tools/song-info/song-info.util.ts';
import { writeSongInfoTool } from '../tools/song-info/write-song-info.tool.ts';
import type { Bridge } from '../types/bridge.interface.ts';

function songIn(dir: string | null): Bridge {
  const song = { open: true, title: 'test', fileUrl: dir ? pathToFileURL(join(dir, 'test.song')).href : null };
  return { status: () => ({ loaded: false, reason: 'fake' }), call: async () => song } as Bridge;
}
const info = {
  song: 'test',
  genre: 'progressive metal',
  key: 'C minor',
  meter: '4/4',
  sections: [
    { name: 'intro', start: 1, end: 4 },
    { name: 'verse', start: 5, end: 12 },
  ],
};

describe('song metadata next to the .song', () => {
  it('writes YAML with lastUpdate, reads it back and refuses a stale write', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'mpm-song-'));
    const path = join(dir, 'mpm-song.yml');
    expect(await readSongInfoTool(songIn(dir)).run({})).toMatchObject({ exists: false, sha256: null });
    const first = writeSongInfo(readSongInfo(path), null, info, new Date(0));
    expect(first.info).toEqual({ ...info, lastUpdate: '1970-01-01T00:00:00.000Z' });
    expect(readFileSync(path, 'utf8')).toContain('song: test\n');
    const write = writeSongInfoTool(songIn(dir));
    await expect(write.run({ expectedSha256: null, info })).rejects.toMatchObject({ code: 'ALREADY_EXISTS' });
    writeFileSync(path, 'song: test\nsections: []\nlastUpdate: x\n');
    await expect(write.run({ expectedSha256: first.sha256, info })).rejects.toMatchObject({ code: 'ALREADY_EXISTS' });
  });

  it('refuses overlapping sections and an unsaved song', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'mpm-song-'));
    const bad = {
      song: 't',
      sections: [
        { name: 'a', start: 1, end: 8 },
        { name: 'b', start: 8, end: 12 },
      ],
    };
    // Arguments are validated before run starts.
    expect(() => writeSongInfoTool(songIn(dir)).run({ expectedSha256: null, info: bad })).toThrow(/overlaps/);
    await expect(readSongInfoTool(songIn(null)).run({})).rejects.toMatchObject({ code: 'NEEDS_INPUT' });
  });
});
