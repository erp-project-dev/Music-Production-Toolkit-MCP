import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';

import type { Bridge } from '../../types/bridge.interface.ts';

import { liveMarkers } from './marker.schema.ts';

export const listMarkersTool = (bridge: Bridge) =>
  defineTool({
    name: 'fender_list_markers',
    title: 'Fender Studio: list live marker positions',
    description:
      'Read marker recall slots 1–20 from the open song, with positions in seconds and bars. Names are not exposed by these commands. complete is false when slot 20 is occupied. Requires stopped playback/recording and Bars transport display; temporarily recalls markers and restores the cursor. Native song Start/End are not included. Example: show the current marker positions.',
    input: {},
    mutates: false,
    run: () => bridge.call('markers', {}, liveMarkers),
  });
