// The project's one Python venv, shared by the MCPs that need Python. Each MCP
// records the packages it needs (.runtime/requirements/<mcp>.txt); the venv is
// then synced to all of them together: what no MCP lists anymore is removed.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { projectPython, projectUv, runtimeDir } from './runtime.util.ts';

const reqDir = join(runtimeDir, 'requirements');

/** MCPs whose Python packages are installed (install.sh re-runs their setup on update). */
export function pythonMcps(): string[] {
  try {
    return readdirSync(reqDir)
      .filter((f) => f.endsWith('.txt'))
      .map((f) => f.slice(0, -4));
  } catch {
    return [];
  }
}

function sync(): void {
  const all = [
    ...new Set(
      pythonMcps().flatMap((id) =>
        readFileSync(join(reqDir, `${id}.txt`), 'utf8')
          .split('\n')
          .filter(Boolean),
      ),
    ),
  ];
  const combined = join(runtimeDir, 'requirements.all.txt');
  writeFileSync(combined, `${all.join('\n')}\n`);
  // Resolve the full tree (with every dependency), then sync the venv to exactly
  // that: anything else in it is removed.
  const lock = join(runtimeDir, 'requirements.lock.txt');
  execFileSync(projectUv, ['pip', 'compile', '-q', '--python', projectPython, combined, '-o', lock], { stdio: 'inherit' });
  execFileSync(projectUv, ['pip', 'sync', '-q', '--python', projectPython, lock], { stdio: 'inherit' });
}

/** Sets this MCP's Python packages, then syncs the venv to every MCP's list. */
export function setPythonPackages(mcpId: string, packages: readonly string[]): void {
  mkdirSync(reqDir, { recursive: true });
  writeFileSync(join(reqDir, `${mcpId}.txt`), `${packages.join('\n')}\n`);
  sync();
}

/** Drops this MCP's packages from the venv (those another MCP still lists stay). */
export function removePythonPackages(mcpId: string): void {
  rmSync(join(reqDir, `${mcpId}.txt`), { force: true });
  sync();
}
