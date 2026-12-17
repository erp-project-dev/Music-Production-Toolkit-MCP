// Audio analysis. See README.md in this folder.
import { PROVIDER_CONTRACT, type Provider } from '@mpm/core/contracts/provider.contract.ts';
import { ownPackage } from '@mpm/core/mcp/package.util.ts';

import { audioSetup } from './setup/setup.ts';
import { analyzeTool } from './tools/analyze.tool.ts';

/** Its own version lives in its package.json (history: CHANGELOG.md); its identity, here. */
const pkg = ownPackage(import.meta.url);

export function audioAnalysis(): Provider {
  return {
    id: 'audio-analysis',
    name: 'Audio analysis',
    kind: 'analyzer',
    version: pkg.version,
    contract: PROVIDER_CONTRACT,
    commandsDoc: pkg.path('docs/commands.md'),
    summary:
      'turn a recording of drums, bass or a synth line into an estimated proposal of notes on the song grid (drum hits by role, pitched notes for bass and synth), for a musician MCP to validate and write',
    tools: () => [analyzeTool()],
    setup: audioSetup,
  };
}
