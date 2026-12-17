import { PROVIDER_CONTRACT, type Provider } from '@mpm/core/contracts/provider.contract.ts';
import { ownPackage } from '@mpm/core/mcp/package.util.ts';

import { groovesTool } from './tools/grooves.tool.ts';
import { mapTool } from './tools/map.tool.ts';
import { readMidiTool } from './tools/read-midi.tool.ts';
import { validateMidiTool } from './tools/validate-midi.tool.ts';
import { writeMidiTool } from './tools/write-midi.tool.ts';

/** Its own version lives in its package.json (history: CHANGELOG.md); its identity, here. */
const pkg = ownPackage(import.meta.url);

export function drummer(): Provider {
  return {
    id: 'drummer',
    name: 'Drummer',
    kind: 'musician',
    version: pkg.version,
    contract: PROVIDER_CONTRACT,
    commandsDoc: pkg.path('docs/commands.md'),
    summary:
      'compose drum parts with pieces (kick, snare, hi-hat openings, toms, cymbals) and map them to the drum plugin the user chooses (EZdrummer 3, General MIDI for any other), search reference grooves, validate and read/create/edit MIDI files with backups, or send the notes to a DAW MCP to write them on a live track; never claims to have listened',
    tools: () => [mapTool(), groovesTool(), readMidiTool(), validateMidiTool(), writeMidiTool()],
  };
}
