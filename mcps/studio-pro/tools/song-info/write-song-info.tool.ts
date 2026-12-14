import { z } from 'zod';

import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';

import type { Bridge } from '../../types/bridge.interface.ts';

import { songInfoSchema } from './song-info.schema.ts';
import { readSongInfo, songInfoPath, writeSongInfo } from './song-info.util.ts';

export const writeSongInfoTool = (bridge: Bridge) =>
  defineTool({
    name: 'fender_write_song_info',
    title: 'Fender Studio: save the song metadata',
    description:
      'Save the metadata of the open song in its folder (mpm-song.yml), replacing it whole; lastUpdate is set on every save. Only what the user said, bar by bar in words or in a screenshot of their markers or arranger track (read the bars from it and show them to the user before saving). Never invent sections. First fender_read_song_info and pass its sha256 (null when the file does not exist); a changed file is refused. Writes nothing in the song itself; the result keeps the previous content.',
    input: {
      expectedSha256: z
        .string()
        .regex(/^[0-9a-f]{64}$/)
        .nullable()
        .describe('sha256 from fender_read_song_info; null when it said exists false'),
      info: songInfoSchema,
    },
    mutates: true,
    async run({ expectedSha256, info }) {
      const before = readSongInfo(await songInfoPath(bridge));
      return { written: true, ...writeSongInfo(before, expectedSha256, info), previous: before.info };
    },
  });
