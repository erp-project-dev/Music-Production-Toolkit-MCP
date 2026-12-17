import { PROVIDER_CONTRACT, type Provider } from '@mpm/core/contracts/provider.contract.ts';
import { ownPackage } from '@mpm/core/mcp/package.util.ts';

import { mapTool } from './tools/map.tool.ts';
import { validateMidiTool } from './tools/validate-midi.tool.ts';
import { writeMidiTool } from './tools/write-midi.tool.ts';

/** Its own version lives in its package.json (history: CHANGELOG.md); its identity, here. */
const pkg = ownPackage(import.meta.url);

export function vocalist(): Provider {
  return {
    id: 'vocalist',
    name: 'Vocalist',
    kind: 'musician',
    version: pkg.version,
    contract: PROVIDER_CONTRACT,
    commandsDoc: pkg.path('docs/commands.md'),
    summary:
      "compose vocal melody ideas (lead, harmony, backing) for a voice type or a singer's own range, validate that they can be sung and write MIDI files or send the notes to a DAW MCP to write them on a live track; asks who sings before composing, never sings or claims to have listened",
    tools: () => [mapTool(), validateMidiTool(), writeMidiTool()],
  };
}
