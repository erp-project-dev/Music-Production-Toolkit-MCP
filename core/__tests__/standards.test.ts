// Project standards that the compiler cannot enforce on its own.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

const root = join(import.meta.dirname, '..', '..');
const SKIP = new Set(['node_modules', 'dist', '.git', '.runtime']);

function filesEnding(dir: string, ext: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    if (SKIP.has(name)) return [];
    const p = join(dir, name);
    return statSync(p).isDirectory() ? filesEnding(p, ext) : p.endsWith(ext) ? [p] : [];
  });
}
const tsFiles = (dir: string) => filesEnding(dir, '.ts');

// `any` used as a type: ": any", "<any>", "as any", "any[]", ", any>", "| any".
const ANY_TYPE = /(?::|<|,|\||\bas)\s*any\b|\bany\s*\[\]/;
const stripComments = (code: string) => code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

describe('standards', () => {
  it('no `any` in any layer (code, Studio scripts, tests): use interfaces, types or unknown', () => {
    const offenders = ['core', 'mcps']
      .flatMap((d) => tsFiles(join(root, d)))
      .flatMap((file) =>
        stripComments(readFileSync(file, 'utf8'))
          .split('\n')
          .map((line, i) => ({ where: `${relative(root, file)}:${i + 1}`, line: line.trim() }))
          .filter(({ line }) => ANY_TYPE.test(line)),
      );
    expect(offenders).toEqual([]);
  });

  it('relative links in the docs point at files that exist', () => {
    const broken = filesEnding(root, '.md').flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)]
        .map((m) => m[1] ?? '')
        .filter((link) => !/^[a-z]+:/.test(link) && !existsSync(join(dirname(file), link)))
        .map((link) => `${relative(root, file)} → ${link}`),
    );
    expect(broken).toEqual([]);
  });
});
