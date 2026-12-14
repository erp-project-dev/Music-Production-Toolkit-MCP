import { errorMessage } from '@mpm/core/errors/mpm.error.ts';
import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';

import { setupNeeded } from '../setup/setup.ts';
import type { Bridge } from '../types/bridge.interface.ts';
import { BRIDGE_OPS } from '../utils/bridge-ops.util.ts';

export const statusTool = (bridge: Bridge) =>
  defineTool({
    name: 'fender_status',
    title: 'Fender Studio: bridge status',
    description:
      'Whether Studio Pro and the MPM Bridge are reachable, and which song is open. Call this first if another fender_* tool fails. If it returns setup (not installed) or bridgeOutdated (installed but older than this server), tell the user and offer the command; run it only if they agree (it changes their Studio Pro profile).',
    input: {},
    mutates: false,
    async run() {
      const setup = setupNeeded();
      if (setup)
        return {
          reachable: false,
          reason: setup.reason,
          setup: { command: setup.command, after: 'Restart Studio Pro after installing.', ask: 'Ask the user before running it.' },
        };
      const status = bridge.status();
      if (!status.loaded) return { reachable: false, reason: status.reason };
      const missing = BRIDGE_OPS.filter((op) => !status.ops.includes(op));
      const outdated = missing.length
        ? {
            bridgeOutdated: {
              missing,
              command: 'node mcps/studio-pro/server.ts install',
              after: 'Quit Studio Pro before installing; open it again after.',
              ask: 'Ask the user before running it.',
            },
          }
        : {};
      try {
        return { reachable: true, ...outdated, song: await bridge.call('song') };
      } catch (e) {
        return { reachable: false, reason: errorMessage(e) };
      }
    },
  });
