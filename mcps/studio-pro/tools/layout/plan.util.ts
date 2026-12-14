// Turns requested tracks into a full plan: names, numbers, pan, folders and
// buses, checked against what the song already has. Pure: no Studio Pro calls,
// so every rule is unit-tested. All problems are collected and reported at
// once; if there is any, nothing is created.
import type { LayoutPlan, LayoutProblem, PlannedGroup, PlannedTrack, TrackRequest } from '../../types/layout.interface.ts';
import type { TrackInfo } from '../../types/track.interface.ts';
import { belongsTo, busName, folderName, parseTrackName, trackName } from '../../utils/naming.util.ts';
import { inLayoutOrder, instrumentRank } from '../../utils/order.util.ts';

const SIDE_PAN = { left: -100, right: 100 } as const;

export interface PlanResult {
  plan: LayoutPlan;
  problems: LayoutProblem[];
}

/** A role-less group (drums-1, drums-2) must not swallow drums-fill-1. */
function sameRole(name: string, role: string | null): boolean {
  return (parseTrackName(name)?.role ?? null) === role;
}

const groupKey = (r: TrackRequest) => `${r.instrument}\u0000${r.role ?? ''}`;

/**
 * extend: instrument-role groups the user explicitly asked to add more tracks
 * to (e.g. "guitar-lead"). Any other group already in the song is refused, so
 * re-sending a layout never duplicates tracks.
 */
export function planLayout(
  requests: readonly TrackRequest[],
  song: readonly TrackInfo[],
  channels: readonly string[],
  extend: readonly string[] = [],
): PlanResult {
  const problems: LayoutProblem[] = [];
  const songNames = new Set(song.map((t) => t.name));

  // 1. Names and pan, per instrument-role group.
  const groups = new Map<string, TrackRequest[]>();
  for (const r of inLayoutOrder(requests)) groups.set(groupKey(r), [...(groups.get(groupKey(r)) ?? []), r]);

  const tracks: PlannedTrack[] = [];
  for (const members of groups.values()) {
    const first = members[0];
    if (!first) continue;
    const role = first.role ?? null;
    const label = trackName(first.instrument, role, null);
    const unsided = members.filter((m) => !m.side);
    const existing = song
      .filter((t) => !t.isFolder && belongsTo(t.name, first.instrument, role ?? undefined) && sameRole(t.name, role))
      .map((t) => t.name);
    if (existing.length && !extend.includes(label)) {
      problems.push({
        code: 'NEEDS_INPUT',
        message: `${label} already has ${existing.length} track(s) in the song (${existing.join(', ')}); not adding more unless the user asks for more ${label} (extend: ["${label}"])`,
      });
      continue;
    }
    const several = members.length + existing.length > 1;
    // Numbers continue after the ones already in the song (synth-pad-3 after -1, -2).
    const numbered = existing
      .map((e) => /-(\d+)$/.exec(e.slice(label.length))?.[1])
      .filter((d) => d !== undefined)
      .map(Number);
    let n = Math.max(0, ...numbered);
    const number = unsided.length > 1 || (unsided.length > 0 && existing.length > 0);
    for (const m of members) {
      const suffix = m.side ?? (number ? ++n : null);
      const name = trackName(m.instrument, role, suffix);
      let pan = m.pan;
      if (pan === undefined && m.side) pan = SIDE_PAN[m.side];
      if (pan === undefined && several) {
        problems.push({ code: 'NEEDS_INPUT', message: `${name}: pan not specified (${label} has several tracks; give side or pan)` });
      }
      tracks.push({ name, type: m.type, instrument: m.instrument, role, pan: pan ?? 0, folder: null, bus: null });
    }
  }

  // 2. Names must be unique, in the request and in the song.
  const seen = new Set<string>();
  for (const t of tracks) {
    if (seen.has(t.name)) problems.push({ code: 'INVALID_INPUT', message: `${t.name}: requested twice` });
    else if (songNames.has(t.name)) problems.push({ code: 'ALREADY_EXISTS', message: `${t.name}: already in the song` });
    seen.add(t.name);
  }

  // 3. Folders: one per instrument-role, even for a lone track (Studio Pro puts
  //    folders after loose tracks, so a loose one would break the order). A
  //    track without a role (drums, bass) needs 2+ to get a folder. Tracks take
  //    the folder's colour in Studio Pro.
  const folders: PlannedGroup[] = [];
  for (const members of groups.values()) {
    const first = members[0];
    if (!first) continue;
    const role = first.role ?? null;
    const name = folderName(first.instrument, role);
    const fresh = tracks.filter((t) => t.instrument === first.instrument && t.role === role);
    const existingTracks = song
      .filter((t) => !t.isFolder && belongsTo(t.name, first.instrument, role ?? undefined) && sameRole(t.name, role))
      .map((t) => t.name);
    if (!role && fresh.length + existingTracks.length < 2) continue;
    const clash = song.find((t) => t.name === name && !t.isFolder);
    if (clash) {
      problems.push({
        code: 'NEEDS_INPUT',
        message: `folder ${name}: a track is already called "${name}"; rename it first (e.g. ${name}-1)`,
      });
      continue;
    }
    for (const t of fresh) t.folder = name;
    folders.push({ name, exists: song.some((t) => t.name === name && t.isFolder), tracks: fresh.map((t) => t.name), existingTracks });
  }

  // 4. Buses: one per instrument-role with 2+ tracks (new + existing). None for a lone track.
  const buses: PlannedGroup[] = [];
  for (const members of groups.values()) {
    const first = members[0];
    if (!first?.role) continue;
    const name = busName(first.instrument, first.role);
    const fresh = tracks.filter((t) => t.instrument === first.instrument && t.role === first.role);
    const existingTracks = song.filter((t) => !t.isFolder && belongsTo(t.name, first.instrument, first.role)).map((t) => t.name);
    if (fresh.length + existingTracks.length < 2) continue;
    for (const t of fresh) t.bus = name;
    buses.push({ name, exists: channels.includes(name), tracks: fresh.map((t) => t.name), existingTracks });
  }

  // 5. Order in a song that already has content. Studio Pro adds a track at
  //    the end and scripts cannot move it, so a new track that does not join
  //    an existing folder must not belong before what is already there
  //    (e.g. a synth after the vocals). Refused rather than left out of order.
  const existingRanks = song
    .filter((t) => !t.isFolder)
    .flatMap((t) => {
      const p = parseTrackName(t.name);
      return p ? [{ name: t.name, rank: instrumentRank(p.instrument) }] : [];
    });
  const last = existingRanks.reduce<{ name: string; rank: number } | null>((m, e) => (!m || e.rank >= m.rank ? e : m), null);
  if (last) {
    for (const t of tracks) {
      const joinsExisting = t.folder !== null && folders.some((f) => f.name === t.folder && f.exists);
      if (joinsExisting || instrumentRank(t.instrument) >= last.rank) continue;
      problems.push({
        code: 'INVALID_INPUT',
        message: `${t.name}: would be created at the end, after ${last.name}, out of the layout order (Studio Pro cannot insert it in place yet). Add it by hand in Studio Pro, or start from an empty song`,
      });
    }
  }

  return { plan: { tracks, folders, buses }, problems };
}
