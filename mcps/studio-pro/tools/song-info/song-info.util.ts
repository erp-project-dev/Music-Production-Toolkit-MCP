import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parse, stringify } from 'yaml';
import { z } from 'zod';

import { MpmError } from '@mpm/core/errors/mpm.error.ts';
import { digest } from '@mpm/core/files/file.util.ts';

import type { Bridge } from '../../types/bridge.interface.ts';

import { fileSchema, SONG_INFO_FILE, type SongInfo } from './song-info.schema.ts';

/** What the bridge's song op returns (the same as fender_status shows). */
const openSongSchema = z.object({ open: z.boolean(), fileUrl: z.string().nullable().optional() });

export interface SongInfoFile {
  path: string;
  exists: boolean;
  sha256: string | null;
  info: (SongInfo & { lastUpdate: string }) | null;
}

/** The metadata file of the song open in Studio Pro, next to its .song file. */
export async function songInfoPath(bridge: Bridge): Promise<string> {
  const song = openSongSchema.parse(await bridge.call('song'));
  if (!song.open) throw new MpmError('NEEDS_INPUT', 'No song is open in Studio Pro.', 'Ask the user to open the song.');
  if (!song.fileUrl?.startsWith('file:'))
    throw new MpmError('NEEDS_INPUT', 'The open song has not been saved yet.', 'Ask the user to save the song in Studio Pro first.');
  return join(dirname(fileURLToPath(song.fileUrl)), SONG_INFO_FILE);
}

export function readSongInfo(path: string): SongInfoFile {
  if (!existsSync(path)) return { path, exists: false, sha256: null, info: null };
  const text = readFileSync(path, 'utf8');
  let parsed: unknown;
  try {
    parsed = parse(text);
  } catch {
    throw new MpmError('INVALID_INPUT', `${path} is not valid YAML.`, 'Show the user the file; do not overwrite it without asking.');
  }
  const file = fileSchema.safeParse(parsed);
  if (!file.success) throw new MpmError('INVALID_INPUT', `${path} does not match the song metadata format: ${file.error.message}`);
  return { path, exists: true, sha256: digest(text), info: file.data };
}

/** Write atomically, only if the file is still the one the caller read; stamps lastUpdate. */
export function writeSongInfo(current: SongInfoFile, expectedSha256: string | null, info: SongInfo, now = new Date()): SongInfoFile {
  if (current.sha256 !== expectedSha256)
    throw new MpmError(
      'ALREADY_EXISTS',
      current.exists
        ? 'The metadata file changed since it was read (or exists already).'
        : 'No metadata file exists yet: pass expectedSha256 null.',
      'Read it again with fender_read_song_info and merge before writing.',
    );
  const text = stringify({ ...info, lastUpdate: now.toISOString() });
  const temp = join(dirname(current.path), `.mpm-${randomUUID()}.tmp`);
  writeFileSync(temp, text, { flag: 'wx' });
  renameSync(temp, current.path);
  const after = readSongInfo(current.path);
  if (after.sha256 !== digest(text)) throw new MpmError('INVALID_INPUT', 'The metadata file did not read back as written.');
  return after;
}
