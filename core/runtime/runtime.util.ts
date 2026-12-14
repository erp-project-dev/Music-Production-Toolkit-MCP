// The project's own Node and Python, installed by ./install.sh into .runtime/
// at the repository root (versions: runtime.json). Shared by every MCP: an MCP
// that needs Python packages adds them to this one venv from its setup.
import { existsSync } from 'node:fs';
import { join } from 'node:path';

/** The repository root (core/ sits in it). */
export const repoRoot = join(import.meta.dirname, '..', '..');
export const runtimeDir = process.env.MPM_RUNTIME ?? join(repoRoot, '.runtime');
export const projectNode = join(runtimeDir, 'node', 'bin', 'node');
export const projectPython = join(runtimeDir, 'venv', 'bin', 'python');
export const projectUv = join(runtimeDir, 'bin', 'uv');

/** Where an MCP keeps large third-party code or models it downloads (inside .runtime/). */
export const vendorDir = (mcpId: string) => join(runtimeDir, 'vendor', mcpId);

export const INSTALL_HINT = 'Run ./install.sh at the repository root (it installs the project Node and Python in .runtime/).';

export function projectPythonReady(): boolean {
  return existsSync(projectPython) && existsSync(projectUv);
}
