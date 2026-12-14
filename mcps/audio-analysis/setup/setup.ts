// Audio analysis setup: its Python packages go into the project's shared venv
// (./install.sh makes it, in .runtime/); the drum models into
// .runtime/vendor/audio-analysis/. Only the CLI calls this: tools never install.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { ProviderSetup } from '@mpm/core/contracts/provider.contract.ts';
import { removePythonPackages, setPythonPackages } from '@mpm/core/runtime/python.util.ts';
import { INSTALL_HINT, projectPython, projectPythonReady, vendorDir } from '@mpm/core/runtime/runtime.util.ts';

import { ADT_STR, ADTOF } from '../data/models.data.ts';

export const vendor = vendorDir('audio-analysis');
export const adtStrDir = join(vendor, 'adt-str');
export const modelsDir = join(vendor, 'models');
const requirements = fileURLToPath(new URL('../worker/requirements.txt', import.meta.url));

function packages(): string[] {
  return readFileSync(requirements, 'utf8')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));
}

const has = (cmd: string, args: string[]) => {
  try {
    return execFileSync(cmd, args, { encoding: 'utf8' }).trim();
  } catch {
    return null;
  }
};

/** Whether everything the worker loads is in place. */
export function analysisReady(): boolean {
  return (
    projectPythonReady() &&
    existsSync(join(adtStrDir, 'adt_transcriber.py')) &&
    ADT_STR.variants.every((v) => existsSync(join(modelsDir, v, 'model.safetensors'))) &&
    has(projectPython, ['-c', 'import torch, librosa, adtof_pytorch']) !== null
  );
}

export const audioSetup: ProviderSetup = {
  plan() {
    return [
      `Python packages in the project's venv (.runtime/venv), synced with uv (packages no MCP needs anymore are removed); needs internet, about 1 GB: ${packages().join(', ')}.`,
      `ADTOF drum model (PyTorch port, pinned): ${ADTOF.package}.`,
      `ADT_STR drum model code (pinned ${ADT_STR.commit.slice(0, 7)}) and its weights ${ADT_STR.variants.join(', ')} from Hugging Face (${ADT_STR.weights}, about 550 MB), in ${vendor}. License CC-BY-SA 4.0.`,
    ];
  },
  requirements() {
    const git = has('git', ['--version']);
    return [
      {
        name: 'Project Python',
        ok: projectPythonReady(),
        found: projectPythonReady() ? has(projectPython, ['-c', 'import platform; print(platform.python_version())']) : null,
        need: 'the project runtime',
        fix: INSTALL_HINT,
      },
      { name: 'Git', ok: !!git, found: git, need: 'any version', fix: 'Install the Xcode Command Line Tools: xcode-select --install' },
    ];
  },
  install() {
    if (!projectPythonReady()) throw new Error(INSTALL_HINT);
    setPythonPackages('audio-analysis', [...packages(), ADTOF.package]);
    if (!existsSync(join(adtStrDir, '.git'))) {
      rmSync(adtStrDir, { recursive: true, force: true });
      execFileSync('git', ['clone', '-q', ADT_STR.repo, adtStrDir], { stdio: 'inherit' });
    }
    execFileSync('git', ['-C', adtStrDir, 'checkout', '-q', ADT_STR.commit], { stdio: 'inherit' });
    const patterns = ADT_STR.variants.flatMap((v) => [`${v}/config.json`, `${v}/adt_config.yaml`, `${v}/model.safetensors`]);
    execFileSync(
      projectPython,
      [
        '-c',
        'import sys, json; from huggingface_hub import snapshot_download; snapshot_download(sys.argv[1], allow_patterns=json.loads(sys.argv[2]), local_dir=sys.argv[3])',
        ADT_STR.weights,
        JSON.stringify(patterns),
        modelsDir,
      ],
      { stdio: 'inherit' },
    );
    // Model variants no longer pinned are removed.
    for (const old of existsSync(modelsDir) ? readdirSync(modelsDir) : [])
      if (!(ADT_STR.variants as readonly string[]).includes(old) && !old.startsWith('.'))
        rmSync(join(modelsDir, old), { recursive: true, force: true });
    if (!analysisReady()) throw new Error('Installed, but the check failed: the models or packages could not be loaded.');
    return 'Audio analysis ready (ADT_STR + ADTOF for drums, pyin for bass and synth). Restart the MCP server in your clients.';
  },
  uninstall() {
    rmSync(vendor, { recursive: true, force: true });
    if (projectPythonReady()) removePythonPackages('audio-analysis');
    return `Removed ${vendor} and its Python packages from the project venv.`;
  },
  status() {
    return { installed: analysisReady(), python: projectPython, vendor };
  },
};
