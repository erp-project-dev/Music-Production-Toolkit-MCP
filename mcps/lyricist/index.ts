import { PROVIDER_CONTRACT, type Provider } from '@mpm/core/contracts/provider.contract.ts';
import { ownPackage } from '@mpm/core/mcp/package.util.ts';

import { fitTool } from './tools/fit.tool.ts';
import { formatTool } from './tools/format.tool.ts';
import { mapTool } from './tools/map.tool.ts';

/** Its own version lives in its package.json (history: CHANGELOG.md); its identity, here. */
const pkg = ownPackage(import.meta.url);

export function lyricist(): Provider {
  return {
    id: 'lyricist',
    name: 'Lyricist',
    kind: 'musician',
    version: pkg.version,
    contract: PROVIDER_CONTRACT,
    commandsDoc: pkg.path('docs/commands.md'),
    summary:
      'write lyrics in any language and return them as a block ready to copy ([Verse I], [Pre-Chorus], [Chorus]…); when the user names a melody (a MIDI file or its notes), fit each line to it, one syllable per note; writes no files',
    tools: () => [mapTool(), formatTool(), fitTool()],
  };
}
