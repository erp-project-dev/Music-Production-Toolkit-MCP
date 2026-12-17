// The workspace package a file belongs to (the nearest package.json above it),
// and its own version. Same answer wherever it runs from.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The folder of the package that holds `fileUrl` (pass import.meta.url). */
export function packageRoot(fileUrl: string): string {
  let dir = dirname(fileURLToPath(fileUrl));
  for (;;) {
    if (existsSync(join(dir, 'package.json'))) return dir;
    const up = dirname(dir);
    if (up === dir) throw new Error(`no package.json above ${fileUrl}`);
    dir = up;
  }
}

/** The package.json of the package that holds `fileUrl`. */
export function readPackage(fileUrl: string): Record<string, unknown> {
  const pkg: unknown = JSON.parse(readFileSync(join(packageRoot(fileUrl), 'package.json'), 'utf8'));
  return typeof pkg === 'object' && pkg !== null ? (pkg as Record<string, unknown>) : {};
}

/**
 * What an MCP takes from its own package, like any npm package: its version
 * (its package.json, independent of the project's) and absolute paths of its
 * own files. Its identity is in its index.ts.
 */
export function ownPackage(fileUrl: string): { version: string; path(file: string): string } {
  const { version } = readPackage(fileUrl);
  const root = packageRoot(fileUrl);
  if (typeof version !== 'string') throw new Error(`${join(root, 'package.json')} has no version`);
  return { version, path: (file) => join(root, file) };
}
