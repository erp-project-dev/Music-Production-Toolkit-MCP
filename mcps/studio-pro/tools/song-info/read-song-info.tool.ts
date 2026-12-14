import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';

import type { Bridge } from '../../types/bridge.interface.ts';

import { readSongInfo, songInfoPath } from './song-info.util.ts';

export const readSongInfoTool = (bridge: Bridge) =>
  defineTool({
    name: 'fender_read_song_info',
    title: 'Fender Studio: read the song metadata',
    description:
      'Read the metadata kept in the folder of the open song (mpm-song.yml): title, description, genre, key, meter, sections with their first and last bar, and lastUpdate. Call it at the start of a session, before composing. Before using it, show the user the sections and ask whether they are still right: if yes, a musician plays only in its own sections; if not, update it with what the user says, or go on without sections (the whole range the user names). exists false means none yet: ask the user and save it with fender_write_song_info. Read-only.',
    input: {},
    mutates: false,
    run: async () => readSongInfo(await songInfoPath(bridge)),
  });
