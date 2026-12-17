import { PROVIDER_CONTRACT, type Provider } from '@mpm/core/contracts/provider.contract.ts';
import { ownPackage } from '@mpm/core/mcp/package.util.ts';

import { mapTool } from './tools/map.tool.ts';
import { performTool } from './tools/perform.tool.ts';
import { readMidiTool } from './tools/read-midi.tool.ts';
import { validateMidiTool } from './tools/validate-midi.tool.ts';
import { writeMidiTool } from './tools/write-midi.tool.ts';

/** Its own version lives in its package.json (history: CHANGELOG.md); its identity, here. */
const pkg = ownPackage(import.meta.url);

export function keyboardist(): Provider {
  return {
    id: 'keyboardist',
    name: 'Keyboardist',
    kind: 'musician',
    version: pkg.version,
    contract: PROVIDER_CONTRACT,
    commandsDoc: pkg.path('docs/commands.md'),
    summary: `compose keys parts (88 keys, two hands, humanized by default; quantized on request) for any piano or keys plugin, validate them and write MIDI files or send the notes to a DAW MCP to write them on a live track; never claims to have listened`,
    tools: () => [mapTool(), performTool(), readMidiTool(), validateMidiTool(), writeMidiTool()],
  };
}
