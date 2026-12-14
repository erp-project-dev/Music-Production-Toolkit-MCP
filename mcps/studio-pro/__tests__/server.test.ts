import { describe, expect, it } from 'vitest';

import { connect, payload } from '@mpm/core/__tests__/helpers/connect.ts';

import { BridgeClient } from '../client/bridge.client.ts';
import { fenderTools } from '../tools/index.ts';

describe('studio-pro as an MCP server', () => {
  it('exposes the Fender Studio tools', async () => {
    const bridge = new BridgeClient({ dir: '/nonexistent', ring: () => {} });
    const c = await connect([
      {
        id: 'fender-studio',
        name: 'Fender',
        kind: 'daw',
        version: '0.0.0',
        contract: 1,
        summary: 's',
        commandsDoc: 'd',
        tools: () => fenderTools(bridge),
      },
    ]);
    const names = (await c.listTools()).tools.map((t) => t.name);
    expect(names).toEqual([
      'fender_status',
      'fender_list_tracks',
      'fender_create_tracks',
      'fender_update_track',
      'fender_set_tempo',
      'fender_list_markers',
      'fender_read_midi',
      'fender_write_midi',
      'fender_read_song_info',
      'fender_write_song_info',
    ]);
    const status = await c.callTool({ name: 'fender_status', arguments: {} });
    expect(payload(status)).toMatchObject({ reachable: false });
  });
});
