// Guards: checks every track tool runs against the live song BEFORE changing
// anything. They do not rely on the AI asking the right questions: an order
// that is incomplete, ambiguous or would clobber something is refused, with a
// hint that sends the AI back to the user.
import { z } from 'zod';

import { MpmError } from '@mpm/core/errors/mpm.error.ts';

import type { Bridge } from '../types/bridge.interface.ts';
import type { TrackInfo } from '../types/track.interface.ts';

const TrackListSchema = z.array(
  z.object({
    index: z.number(),
    name: z.string(),
    mediaType: z.string().nullable(),
    isFolder: z.boolean(),
    color: z.string().nullable(),
  }),
);

/** "#bbggrr" -> "#rrggbb". */
export const bgrToRgb = (hex: string): string => `#${hex.slice(5, 7)}${hex.slice(3, 5)}${hex.slice(1, 3)}`;

const ChannelListSchema = z.array(z.object({ label: z.string() }));

/** The song's tracks right now. Studio Pro hides the tracks of a collapsed
 *  folder from scripts' track list, but their mixer channels stay listed, so
 *  tracks seen only through their channel are added (at the end, index -1). */
export async function currentTracks(bridge: Bridge): Promise<TrackInfo[]> {
  // A track's own colour property is BGR (the mixer channel's is RGB): swap.
  const tracks = (await bridge.call('listTracks', {}, TrackListSchema)).map((t) => ({ ...t, color: t.color && bgrToRgb(t.color) }));
  const channels = await bridge.call('channels', {}, ChannelListSchema);
  const known = new Set(tracks.map((t) => t.name));
  for (const { label } of channels) {
    if (known.has(label) || label === 'Main' || label.startsWith('bus-')) continue;
    known.add(label);
    tracks.push({ index: -1, name: label, mediaType: 'Audio', isFolder: false, color: null });
  }
  return tracks;
}

/** A new track or folder name must not exist yet (Studio Pro allows duplicates; we don't). */
export function assertNameFree(tracks: readonly TrackInfo[], name: string): void {
  if (tracks.some((t) => t.name === name)) {
    throw new MpmError(
      'ALREADY_EXISTS',
      `A track named "${name}" already exists.`,
      'Ask the user whether to use another name or update the existing track (fender_update_track).',
    );
  }
}

/** The track to change must exist exactly once. */
export function assertTrackExists(tracks: readonly TrackInfo[], name: string): TrackInfo {
  const hits = tracks.filter((t) => t.name === name && !t.isFolder);
  const [hit] = hits;
  if (!hit) throw new MpmError('NOT_FOUND', `No track named "${name}".`, 'Call fender_list_tracks and ask the user which track they mean.');
  if (hits.length > 1)
    throw new MpmError(
      'AMBIGUOUS',
      `${hits.length} tracks are named "${name}".`,
      'Ask the user to rename one of them in Studio Pro first.',
    );
  return hit;
}
