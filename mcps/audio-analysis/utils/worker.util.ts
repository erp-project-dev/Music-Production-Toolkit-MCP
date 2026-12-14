// Runs one Python worker (worker/<name>.py) in the venv made by setup: JSON in
// on stdin, JSON out on stdout. Progress on stderr is kept for errors only.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { MpmError } from '@mpm/core/errors/mpm.error.ts';
import { projectPython } from '@mpm/core/runtime/runtime.util.ts';

import { analysisReady } from '../setup/setup.ts';

const TIMEOUT_MS = 10 * 60_000;

let ready = false;

export function runWorker(name: 'drums' | 'pitch', request: Record<string, unknown>, python = projectPython): Promise<unknown> {
  if (!ready) ready = existsSync(python) && analysisReady();
  if (!ready)
    throw new MpmError(
      'NOT_SUPPORTED',
      'The audio analysis is not installed on this machine.',
      'Ask the user to run ./install.sh at the repository root if they have not, then `.runtime/node/bin/node mcps/audio-analysis/server.ts install`, and restart the MCP.',
    );
  const script = fileURLToPath(new URL(`../worker/${name}.py`, import.meta.url));
  return new Promise((resolve, reject) => {
    const child = spawn(python, [script], { stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    const timer = setTimeout(() => child.kill('SIGKILL'), TIMEOUT_MS);
    child.stdout.on('data', (b: Buffer) => {
      out += b.toString();
    });
    child.stderr.on('data', (b: Buffer) => {
      err += b.toString();
    });
    child.on('error', (e) => {
      clearTimeout(timer);
      reject(e);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0) {
        const last = err.trim().split('\n').slice(-3).join(' ');
        reject(
          new MpmError(
            'INVALID_INPUT',
            `The analysis failed: ${last || `exit ${code}`}`,
            'Check that the file is a readable WAV/AIFF/FLAC.',
          ),
        );
        return;
      }
      try {
        resolve(JSON.parse(out) as unknown);
      } catch {
        reject(new MpmError('INVALID_INPUT', 'The analysis returned no result.'));
      }
    });
    child.stdin.end(JSON.stringify(request));
  });
}
