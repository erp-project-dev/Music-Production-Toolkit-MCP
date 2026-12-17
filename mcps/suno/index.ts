import { PROVIDER_CONTRACT, type Provider } from '@mpm/core/contracts/provider.contract.ts';
import { ownPackage } from '@mpm/core/mcp/package.util.ts';

import { mapTool } from './tools/map.tool.ts';
import { promptTool } from './tools/prompt.tool.ts';

/** Its own version lives in its package.json (history: CHANGELOG.md); its identity, here. */
const pkg = ownPackage(import.meta.url);

export function suno(): Provider {
  return {
    id: 'suno',
    name: 'Suno',
    kind: 'prompt',
    version: pkg.version,
    contract: PROVIDER_CONTRACT,
    commandsDoc: pkg.path('docs/commands.md'),
    summary:
      "turn the song's lyrics (a [Label] block, in its own language), structure and style into a valid Suno prompt: title, style in English, styles to exclude and lyrics with Suno's section tags, checked against the limits of the Suno model the user chooses; calls no service, ready to copy",
    tools: () => [mapTool(), promptTool()],
  };
}
