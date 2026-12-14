import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

/**
 * Where a new MIDI file goes when the user gives no path: ~/Music/music-production-mcp
 * (MPM_MUSIC_DIR overrides it). macOS paths for now; Windows is on the roadmap.
 */
export const musicDir = process.env.MPM_MUSIC_DIR ?? join(homedir(), 'Music', 'music-production-mcp');

/** Lower-case kebab-case, safe as a file name. */
const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/**
 * A free path for a new file: <dir>/<mcpId>/<name>.mid, or <name>-2.mid, -3… when
 * taken, so nothing is ever overwritten. Without a name: <mcpId>-<date>-<time>.
 * Does not create the folder.
 */
export function newMidiPath(mcpId: string, name?: string, dir: string = musicDir, now = new Date()): string {
  const stamp = now.toISOString().slice(0, 19).replace('T', '-').replace(/:/g, '');
  const base = slug(name ?? '') || `${mcpId}-${stamp}`;
  const folder = join(dir, mcpId);
  for (let n = 1; ; n++) {
    const path = join(folder, n === 1 ? `${base}.mid` : `${base}-${n}.mid`);
    if (!existsSync(path)) return path;
  }
}
