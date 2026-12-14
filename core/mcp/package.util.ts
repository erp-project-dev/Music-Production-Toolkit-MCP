// The workspace package a file belongs to (the nearest package.json above it),
// and the repository's single version. Same answer wherever it runs from.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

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

/** The repository root: the nearest package.json above `fileUrl` that declares workspaces. */
function repoRoot(fileUrl: string): string {
  let dir = packageRoot(fileUrl);
  for (;;) {
    if ('workspaces' in readPackage(pathToFileURL(join(dir, 'package.json')).href)) return dir;
    const up = dirname(dir);
    if (up === dir) throw new Error(`no workspace root above ${fileUrl}`);
    dir = up;
  }
}

/**
 * What an MCP takes from the repository: the one version of the whole repo
 * (root package.json) and absolute paths of its own files. Its identity is in its index.ts.
 */
export function ownPackage(fileUrl: string): { version: string; path(file: string): string } {
  const { version } = readPackage(pathToFileURL(join(repoRoot(fileUrl), 'package.json')).href);
  if (typeof version !== 'string') throw new Error('the root package.json has no version');
  const root = packageRoot(fileUrl);
  return { version, path: (file) => join(root, file) };
}
