// Fender Studio Pro (formerly PreSonus Studio One). See README.md in this folder.
import { PROVIDER_CONTRACT, type Provider } from '@mpm/core/contracts/provider.contract.ts';
import { ownPackage } from '@mpm/core/mcp/package.util.ts';

import { BridgeClient } from './client/bridge.client.ts';
import { openDoorbell, ring } from './client/doorbell.client.ts';
import { mailboxDir } from './setup/paths.ts';
import { fenderSetup } from './setup/setup.ts';
import { fenderTools } from './tools/index.ts';

/** Its own version lives in its package.json (history: CHANGELOG.md); its identity, here. */
const pkg = ownPackage(import.meta.url);

export function fenderStudio(): Provider {
  const bridge = new BridgeClient({ dir: mailboxDir, ring });
  return {
    id: 'fender-studio',
    name: 'Fender Studio Pro',
    kind: 'daw',
    version: pkg.version,
    contract: PROVIDER_CONTRACT,
    commandsDoc: pkg.path('docs/commands.md'),
    summary:
      'lay out tracks by a naming convention (folders, buses, pan), list tracks, rename/pan one track, set BPM at the playhead, insert key signatures, create structure markers, read complete live MIDI parts/notes and supply guarded live MIDI editing to instrument integrations',
    // Publish the MIDI port early so Studio Pro finds it; errors surface on first call.
    tools: () => {
      void openDoorbell().catch(() => {});
      return fenderTools(bridge);
    },
    setup: fenderSetup,
  };
}
