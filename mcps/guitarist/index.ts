import { PROVIDER_CONTRACT, type Provider } from '@mpm/core/contracts/provider.contract.ts';
import { ownPackage } from '@mpm/core/mcp/package.util.ts';

import { mapTool } from './tools/map.tool.ts';
import { readMidiTool } from './tools/read-midi.tool.ts';
import { validateMidiTool } from './tools/validate-midi.tool.ts';
import { writeMidiTool } from './tools/write-midi.tool.ts';

/** Its own version lives in its package.json (history: CHANGELOG.md); its identity, here. */
const pkg = ownPackage(import.meta.url);

export function guitarist(): Provider {
  return {
    id: 'guitarist',
    name: 'Guitarist',
    kind: 'musician',
    version: pkg.version,
    contract: PROVIDER_CONTRACT,
    commandsDoc: pkg.path('docs/commands.md'),
    summary:
      'compose rhythm and lead guitar parts in the tuning the user plays (standard, drop D, 7-string… or their own), check every chord can be played on the fretboard and return its fingering (tab), write MIDI files or send the notes to a DAW MCP to write them on a live track; asks the tuning first, never claims to have listened',
    tools: () => [mapTool(), readMidiTool(), validateMidiTool(), writeMidiTool()],
  };
}
