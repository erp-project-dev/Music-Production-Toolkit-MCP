// The fender_* tools. Adding a tool: one <name>.tool.ts here + one line below.
import type { ToolDefinition } from '@mpm/core/contracts/provider.contract.ts';

import type { Bridge } from '../types/bridge.interface.ts';

import { createTracksTool } from './layout/create-tracks.tool.ts';
import { listTracksTool } from './list-tracks.tool.ts';
import { listMarkersTool } from './markers/list-markers.tool.ts';
import { readMidiTool } from './midi/read-midi.tool.ts';
import { writeMidiTool } from './midi/write-midi.tool.ts';
import { setTempoTool } from './song/set-tempo.tool.ts';
import { readSongInfoTool } from './song-info/read-song-info.tool.ts';
import { writeSongInfoTool } from './song-info/write-song-info.tool.ts';
import { statusTool } from './status.tool.ts';
import { updateTrackTool } from './update-track.tool.ts';

export function fenderTools(bridge: Bridge): ToolDefinition[] {
  return [
    statusTool,
    listTracksTool,
    createTracksTool,
    updateTrackTool,
    setTempoTool,
    listMarkersTool,
    readMidiTool,
    writeMidiTool,
    readSongInfoTool,
    writeSongInfoTool,
  ].map((make) => make(bridge));
}
