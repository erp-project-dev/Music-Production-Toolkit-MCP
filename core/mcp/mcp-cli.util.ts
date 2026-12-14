// Each provider's MCP entry point (its server.ts) calls runMcp with itself:
//   <mcp>                          run the MCP server on stdio
//   <mcp> status                   version and machine setup
//   <mcp> install [--target <path>]
//   <mcp> uninstall [--target <path>]
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';

import type { Provider, ProviderSetup, SetupRequirement } from '../contracts/provider.contract.ts';
import { errorMessage } from '../errors/mpm.error.ts';

import { createServer } from './mcp-server.util.ts';

/** Node runs the .ts sources directly (type stripping on by default). */
const NODE_MIN = [22, 18] as const;

/** Runs one provider as its own MCP server, or one of its CLI commands. */
export function runMcp(provider: Provider, argv: readonly string[] = process.argv.slice(2)): void {
  main(provider, argv).catch((e: unknown) => {
    console.error(errorMessage(e));
    process.exit(1);
  });
}

async function main(provider: Provider, argv: readonly string[]): Promise<void> {
  const [cmd, ...rest] = argv;
  const flag = (name: string): string | undefined => {
    const i = rest.indexOf(name);
    return i >= 0 ? rest[i + 1] : undefined;
  };
  if (!cmd) {
    await createServer({ name: `mpm-${provider.id}`, version: provider.version }, [provider]).connect(new StdioServerTransport());
    // The client owns our lifetime: when it closes stdin (quit, crash), exit,
    // even if something (the MIDI port, a socket) would keep Node alive.
    process.stdin.once('end', () => process.exit(0));
    process.stdin.once('close', () => process.exit(0));
    return;
  }
  if (cmd === 'status') {
    console.log(
      JSON.stringify({ id: provider.id, version: provider.version, setup: provider.setup?.status() ?? 'no setup needed' }, null, 2),
    );
    return;
  }
  if (cmd === 'install' || cmd === 'uninstall') {
    if (!provider.setup) throw new Error(`${provider.name} needs no installation.`);
    const options = { target: flag('--target') };
    if (cmd === 'uninstall') {
      console.log(provider.setup.uninstall(options));
      return;
    }
    process.exitCode = installWithChecks(provider.name, provider.setup, options) ? 0 : 1;
    return;
  }
  throw new Error(`Unknown command "${cmd}". Use: status | install | uninstall (no command runs the MCP server).`);
}

/** Explain, check the requirements, install, then say done or pending. */
function installWithChecks(name: string, setup: ProviderSetup, options: { target?: string | undefined }): boolean {
  console.log(`Install: ${name}\n\nWhat it installs:`);
  for (const line of setup.plan(options)) console.log(`  - ${line}`);
  const [major = 0, minor = 0] = process.versions.node.split('.').map(Number);
  const requirements: SetupRequirement[] = [
    {
      name: 'Node.js',
      ok: major > NODE_MIN[0] || (major === NODE_MIN[0] && minor >= NODE_MIN[1]),
      found: process.versions.node,
      need: `${NODE_MIN.join('.')} or newer`,
      fix: 'Install Node.js from nodejs.org.',
    },
    ...setup.requirements(options),
  ];
  console.log('\nRequirements:');
  for (const r of requirements)
    console.log(
      `  ${r.ok ? '✓' : '✗'} ${r.name}: ${r.found ?? (r.ok ? 'ok' : 'not found')} (needs ${r.need})${r.ok || !r.fix ? '' : `\n      → ${r.fix}`}`,
    );
  const missing = requirements.filter((r) => !r.ok);
  if (missing.length) {
    console.log(`\nPending: nothing was installed. Fix ${missing.map((r) => r.name).join(', ')} and run install again.`);
    return false;
  }
  console.log('\nInstalling…\n');
  try {
    const next = setup.install(options);
    console.log(`\n✓ Done.\n${next}`);
    return true;
  } catch (e: unknown) {
    console.log(`\n✗ Pending: ${errorMessage(e)}\nRun install again once it is fixed.`);
    return false;
  }
}
