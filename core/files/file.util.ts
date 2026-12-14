import { createHash, randomUUID } from 'node:crypto';
import { existsSync, linkSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';

import { MpmError } from '../errors/mpm.error.ts';

export const digest = (data: Uint8Array | string): string => createHash('sha256').update(data).digest('hex');
export function readBounded(path: string, max = 64 * 1024 * 1024): Buffer {
  if (!statSync(path).isFile() || statSync(path).size > max)
    throw new MpmError('INVALID_INPUT', 'Expected a regular file within the size limit.');
  const data = readFileSync(path);
  if (data.length > max) throw new MpmError('INVALID_INPUT', 'File exceeded the size limit while reading.');
  return data;
}

/** Publish fully written bytes atomically; never overwrite an existing path. */
export function writeNewMidi(path: string, bytes: Uint8Array): string {
  const output = resolve(path);
  if (extname(output).toLowerCase() !== '.mid') throw new MpmError('INVALID_INPUT', 'Output must be a .mid file.');
  const temp = join(dirname(output), `.mpm-${randomUUID()}.tmp`);
  try {
    writeFileSync(temp, bytes, { flag: 'wx' });
    linkSync(temp, output);
  } finally {
    if (existsSync(temp)) unlinkSync(temp);
  }
  if (digest(readFileSync(output)) !== digest(bytes))
    throw new MpmError('INVALID_INPUT', 'Written MIDI did not match its expected content. Inspect the output before using it.');
  return output;
}

export function backupSource(sourcePath: string, outputPath: string, bytes: Uint8Array): string {
  const sha = digest(bytes);
  const backup = join(dirname(resolve(outputPath)), `${basename(sourcePath, extname(sourcePath))}.backup-${sha.slice(0, 16)}.mid`);
  if (existsSync(backup)) {
    if (digest(readFileSync(backup)) !== sha) throw new MpmError('ALREADY_EXISTS', 'Backup path exists with different content.');
    return backup;
  }
  return writeNewMidi(backup, bytes);
}
