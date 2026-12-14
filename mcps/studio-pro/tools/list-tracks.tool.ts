import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';

import type { Bridge } from '../types/bridge.interface.ts';

import { currentTracks } from './guards.util.ts';

export const listTracksTool = (bridge: Bridge) =>
  defineTool({
    name: 'fender_list_tracks',
    title: 'Fender Studio: list tracks',
    description:
      'Tracks of the open song in order: name, type (Audio/Music), folder or not, colour (#rrggbb). Tracks inside collapsed folders come last (index -1).',
    input: {},
    mutates: false,
    run: () => currentTracks(bridge),
  });
