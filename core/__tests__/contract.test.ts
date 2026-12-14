// The contract every MCP in mcps/ must meet, found on disk (no list to keep):
// what an MCP must have and must not do, plus the
// repository version. A new MCP (by hand, by the new-mcp skill or by another
// agent) fails here until it complies.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import { describe, expect, it } from 'vitest';

import { PROVIDER_CONTRACT, type Provider } from '../contracts/provider.contract.ts';

const root = join(import.meta.dirname, '..', '..');
const mcpsDir = join(root, 'mcps');
const MCPS = readdirSync(mcpsDir);
const SEMVER = /^\d+\.\d+\.\d+$/;

/** mcps/<name>/, from its commands doc path. */
const folderOf = (commandsDoc: string) => dirname(dirname(commandsDoc));

function tsFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? tsFiles(p) : p.endsWith('.ts') ? [p] : [];
  });
}

const isProvider = (v: unknown): v is Provider => typeof v === 'object' && v !== null && 'id' in v && 'tools' in v;

/** Every MCP in mcps/: the Provider its index.ts exports a factory for. */
const providers: Provider[] = await Promise.all(
  MCPS.map(async (name) => {
    const mod: Record<string, unknown> = await import(pathToFileURL(join(mcpsDir, name, 'index.ts')).href);
    const made = Object.values(mod)
      .flatMap((v) => (typeof v === 'function' ? [v()] : []))
      .find(isProvider);
    if (!made) throw new Error(`mcps/${name}/index.ts exports no Provider factory`);
    return made;
  }),
);

describe.each(providers.map((p) => [p.id, p] as const))('provider %s', (_id, p) => {
  const folder = folderOf(p.commandsDoc);
  const rel = relative(mcpsDir, folder);

  it('lives in mcps/<name>/', () => {
    expect(rel.split('/')).toHaveLength(1);
    expect(MCPS).toContain(rel);
    expect(existsSync(join(folder, 'index.ts'))).toBe(true);
  });

  it('is its own MCP server: server.ts', () => {
    expect(existsSync(join(folder, 'server.ts')), `${rel}/server.ts`).toBe(true);
  });

  it('implements the current contract', () => {
    expect(p.contract).toBe(PROVIDER_CONTRACT);
  });

  it("reports the repository's version; its CHANGELOG sections are repository versions linked from the root", () => {
    const repo = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { version: string };
    expect(p.version).toBe(repo.version);
    const changelog = join(folder, 'CHANGELOG.md');
    expect(existsSync(changelog), `${rel}/CHANGELOG.md`).toBe(true);
    const rootLog = readFileSync(join(root, 'CHANGELOG.md'), 'utf8');
    for (const [, v] of readFileSync(changelog, 'utf8').matchAll(/^## (\S+)/gm))
      expect(rootLog, `${rel} ${v}`).toMatch(new RegExp(`^## ${(v ?? '').replace(/\./g, '\\.')}\\b`, 'm'));
    expect(rootLog).toContain(`mcps/${rel}/CHANGELOG.md`);
  });

  it('documents itself: README.md and docs/commands.md', () => {
    expect(existsSync(join(folder, 'README.md')), `${rel}/README.md`).toBe(true);
    expect(existsSync(p.commandsDoc), p.commandsDoc).toBe(true);
    expect(p.summary.length).toBeGreaterThan(10);
  });

  it('names all its tools with one prefix of its own', () => {
    const prefixes = new Set(p.tools().map((t) => t.name.split('_')[0]));
    expect(prefixes.size).toBe(1);
    const others = providers.filter((o) => o !== p).flatMap((o) => o.tools().map((t) => t.name.split('_')[0]));
    expect(others).not.toContain([...prefixes][0]);
  });

  it('never names another MCP: its tools, its id or its folder (the AI routes between MCPs)', () => {
    const others = providers.filter((o) => o !== p);
    const names = [
      ...new Set(others.flatMap((o) => [`${o.tools()[0]?.name.split('_')[0] ?? o.id}_`, o.id, relative(mcpsDir, folderOf(o.commandsDoc))])),
    ];
    const files = (function walk(dir: string): string[] {
      return readdirSync(dir).flatMap((n) => {
        const f = join(dir, n);
        if (n === 'node_modules' || n === '__tests__') return [];
        return statSync(f).isDirectory() ? walk(f) : /\.(ts|md)$/.test(n) ? [f] : [];
      });
    })(folder);
    const offenders = files.flatMap((file) => {
      const text = readFileSync(file, 'utf8');
      return names
        .filter((n) => new RegExp(`(^|[^\\w-])${n.replace(/[-]/g, '\\-')}`, 'm').test(text))
        .map((n) => `${relative(root, file)} → ${n}`);
    });
    expect(offenders).toEqual([]);
  });

  it('is the workspace package @mpm/<folder>-mcp, without a version', () => {
    const pkg = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8')) as { name: string; version?: string };
    expect(pkg.name).toBe(`@mpm/${rel}-mcp`);
    expect(pkg.version).toBeUndefined();
  });

  it('depends on no other provider, in package.json or in imports (only @mpm/core)', () => {
    const pkg = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8')) as { dependencies?: Record<string, string> };
    const deps = Object.keys(pkg.dependencies ?? {}).filter((d) => d.startsWith('@mpm/') && d !== '@mpm/core');
    expect(deps).toEqual([]);
    const offenders = tsFiles(folder)
      .filter((file) => !file.includes('/dist/'))
      .flatMap((file) =>
        [...readFileSync(file, 'utf8').matchAll(/from\s+['"]([^'"]+)['"]/g)]
          .map((m) => m[1] ?? '')
          .filter((spec) =>
            spec.startsWith('.')
              ? (() => {
                  const target = resolve(dirname(file), spec);
                  return target.startsWith(`${mcpsDir}/`) && !target.startsWith(`${folder}/`);
                })()
              : spec.startsWith('@mpm/') && !spec.startsWith('@mpm/core/'),
          )
          .map((spec) => `${relative(root, file)} → ${spec}`),
      );
    expect(offenders).toEqual([]);
  });
});

describe('providers', () => {
  it('the repository has one semver version with its entry in the root CHANGELOG.md', () => {
    const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { version: string };
    expect(version).toMatch(SEMVER);
    expect(readFileSync(join(root, 'CHANGELOG.md'), 'utf8')).toMatch(new RegExp(`^## ${version.replace(/\./g, '\\.')}\\b`, 'm'));
  });

  it('have unique ids', () => {
    const ids = providers.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('every provider folder is registered', () => {
    const registered = new Set(providers.map((p) => relative(mcpsDir, folderOf(p.commandsDoc))));
    expect(MCPS.filter((f) => !registered.has(f))).toEqual([]);
  });

  it('are workspaces, and share one range of each dependency', () => {
    const app = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { dependencies: Record<string, string> };
    const pkgs = [join(root, 'core'), ...providers.map((p) => folderOf(p.commandsDoc))].map(
      (dir) =>
        JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as {
          name: string;
          dependencies?: Record<string, string>;
        },
    );
    // core is code, not a release: it is linked, never pinned.
    for (const pkg of pkgs)
      for (const [dep, range] of Object.entries(pkg.dependencies ?? {}))
        if (dep.startsWith('@mpm/')) expect(range, `${pkg.name} → ${dep}`).toBe('*');
    const ranges = new Map<string, Set<string>>();
    for (const deps of [app.dependencies, ...pkgs.map((p) => p.dependencies ?? {})])
      for (const [dep, range] of Object.entries(deps)) ranges.set(dep, (ranges.get(dep) ?? new Set()).add(range));
    expect([...ranges].filter(([, r]) => r.size > 1).map(([d, r]) => `${d}: ${[...r].join(' vs ')}`)).toEqual([]);
  });
});
