// fender_create_tracks: lays out tracks by the naming convention. Plans
// everything first (names, pan, folders, buses) against the live
// song; if anything is missing or clashes, refuses with the full list and
// creates nothing. Then creates, and reports every step.
import { createHash } from 'node:crypto';

import { z } from 'zod';

import { errorMessage, MpmError } from '@mpm/core/errors/mpm.error.ts';
import { defineTool } from '@mpm/core/mcp/define-tool.util.ts';

import type { Bridge } from '../../types/bridge.interface.ts';
import type { LayoutPlan, PlannedGroup } from '../../types/layout.interface.ts';
import type { Step } from '../../types/step.interface.ts';
import { exampleLine } from '../../utils/example.util.ts';
import { currentTracks } from '../guards.util.ts';
import { applyStyle } from '../track-steps.util.ts';

import { planLayout } from './plan.util.ts';
import { trackField } from './track.schema.ts';

const TRACK_TYPES = { 'audio-mono': 'audioMono', 'audio-stereo': 'audioStereo', instrument: 'instrument' } as const;
const AddTrackResult = z.object({ added: z.array(z.string()) });

/** Waits until a track named `name` is listed (Studio Pro lists new tracks late). */
async function waitForTrack(bridge: Bridge, name: string, waitMs = 3000): Promise<void> {
  const until = Date.now() + waitMs;
  for (;;) {
    if ((await currentTracks(bridge)).some((t) => t.name === name)) return;
    if (Date.now() > until) throw new Error(`Studio Pro did not list ${name} within ${waitMs} ms`);
    await new Promise((r) => setTimeout(r, 150));
  }
}

/** Adds a track and returns its name. Studio Pro can list the new track a
 *  moment after the command, so when the bridge did not see it, list again. */
async function addTrack(bridge: Bridge, type: string, waitMs = 3000): Promise<string> {
  const before = new Set((await currentTracks(bridge)).map((t) => t.name));
  let added: string[] = [];
  try {
    ({ added } = await bridge.call('addTrack', { type }, AddTrackResult));
  } catch (e) {
    // Bridges installed before 0.1.1 report the late track as an error.
    if (!/no new track appeared/.test(errorMessage(e))) throw e;
  }
  if (added.length === 1 && added[0]) return added[0];
  const until = Date.now() + waitMs;
  for (;;) {
    const fresh = (await currentTracks(bridge)).filter((t) => !t.isFolder && !before.has(t.name));
    if (fresh.length === 1 && fresh[0]) return fresh[0].name;
    if (fresh.length > 1) throw new Error(`Studio Pro added ${fresh.length} tracks (${fresh.map((t) => t.name).join(', ')}), expected one`);
    if (Date.now() > until) throw new Error(`Studio Pro ran the command but no new track appeared within ${waitMs} ms`);
    await new Promise((r) => setTimeout(r, 150));
  }
}
const Channels = z.array(z.object({ label: z.string() }));

interface GroupReport {
  name: string;
  ok: boolean;
  created: boolean;
  tracks: string[];
  error?: string;
}

async function runGroup(
  group: PlannedGroup,
  made: ReadonlySet<string>,
  create: () => Promise<unknown>,
  fill: (tracks: string[]) => Promise<unknown>,
): Promise<GroupReport> {
  const tracks = [...group.tracks.filter((t) => made.has(t)), ...group.existingTracks];
  try {
    if (!group.exists) await create();
    if (tracks.length) await fill(tracks);
    return { name: group.name, ok: true, created: !group.exists, tracks };
  } catch (e) {
    return { name: group.name, ok: false, created: false, tracks, error: errorMessage(e) };
  }
}

export const createTracksTool = (bridge: Bridge) =>
  defineTool({
    name: 'fender_create_tracks',
    title: 'Fender Studio: create tracks',
    description: [
      'Create one or more tracks by the naming convention instrument-role-side (guitar-riff-left, guitar-lead-2, bass).',
      'The server derives names, numbers tracks that share instrument+role and pans left/right.',
      'Each instrument+role gets a folder, even for a single track; tracks without a role get a folder only with 2+ tracks. Each role with 2+ tracks gets a bus (bus-guitar-riff).',
      'Child tracks inherit the base colour of their folder through Studio Pro; this tool never sets colours. Empty instrument tracks have no mixer channel for pan until an instrument is loaded.',
      'Describe each track by parts; do not invent what the user did not say (count, type, side or pan): ask.',
      'Groups are laid out in a fixed order: drums, percussion, bass, synth, keys, guitar, other instruments, vocal last. Instrument (MIDI) tracks are created empty.',
      'Starting a project: understand it first. Ask what kind of project it is (genre, style, which instruments they play or program, vocals or not) unless they already said.',
      'Then design the layout for that project yourself and send it as tracks. Keep it basic (the user expands it later); do not add what they did not ask for without saying so in the preview.',
      `Example of a basic rock layout, for reference only: ${exampleLine()}.`,
      'If anything is missing or clashes, nothing is created and every problem is listed. In a song that already has content it only adds: it never changes or removes existing tracks, refuses names in use, and refuses a track that would land out of order (it can only be added at the end). Do not re-send a whole layout to a song that has one: add only what is missing. A group already in the song (e.g. guitar-lead) is refused unless it is in extend, which only goes there when the user asked for more of it.',
      'Two calls, always: without confirm it only returns a preview and a confirm code. Show the preview to the user; only after they approve it, call again with the same arguments and that confirm code. Never confirm on your own.',
    ].join(' '),
    input: {
      tracks: z.array(trackField).optional().describe("Tracks to create, designed for the user's project"),
      extend: z
        .array(z.string())
        .optional()
        .describe(
          'Instrument-role groups already in the song that the user explicitly asked to add more tracks to, e.g. ["guitar-lead"]. Without it, a group already in the song is refused (no duplicates).',
        ),
      confirm: z
        .string()
        .optional()
        .describe('The confirm code from the preview, once the user approved it. Leave out to get the preview.'),
    },
    mutates: true,
    async run({ tracks, extend, confirm }) {
      const requests = tracks ?? [];
      if (!requests.length) throw new MpmError('NEEDS_INPUT', 'no tracks given', 'Ask the user about the project, then design the tracks.');
      const song = await currentTracks(bridge);
      const channels = (await bridge.call('channels', {}, Channels)).map((c) => c.label);
      const { plan, problems } = planLayout(requests, song, channels, extend ?? []);
      const [first] = problems;
      if (first) {
        throw new MpmError(
          first.code,
          problems.map((p) => p.message).join('; '),
          'Nothing was created. Ask the user for what is missing, then call again with the complete list.',
        );
      }
      // Preview first, always: the code ties the approval to this exact plan on
      // this song, so a changed request or song needs a new preview.
      const preview = summary(plan);
      const code = createHash('sha256').update(JSON.stringify(preview)).digest('hex').slice(0, 8);
      if (confirm === undefined) {
        const existing = song.filter((t) => !t.isFolder).map((t) => t.name);
        const songNote = existing.length
          ? `The song already has ${existing.length} track(s); these are ADDED to them (nothing existing is changed). Tell the user.`
          : 'Empty song.';
        return {
          preview: true,
          created: 0,
          song: songNote,
          existing,
          layout: previewLines(plan),
          plan: preview,
          confirm: code,
          next: 'Show this layout to the user. If they approve, call again with the same arguments and confirm.',
        };
      }
      if (confirm !== code) {
        throw new MpmError(
          'NEEDS_INPUT',
          'the confirm code does not match this plan (the request or the song changed since the preview)',
          'Call without confirm for a new preview and show it to the user.',
        );
      }

      const created: { track: string; ok: boolean; steps: Step[] }[] = [];
      const made = new Set<string>();
      for (const t of plan.tracks) {
        const steps: Step[] = [];
        try {
          if (t.type === 'instrument') {
            // Empty MIDI track: created with its name. It has no mixer channel
            // until an instrument is loaded, so pan cannot be set yet.
            await bridge.call('addInstrumentTrack', { name: t.name });
            await waitForTrack(bridge, t.name);
            steps.push({ step: 'create', ok: true, result: { created: t.name } });
            made.add(t.name);
            // No mixer channel until an instrument is loaded: Studio Pro's scripts
            // cannot pan it before that (fender_update_track can after).
          } else {
            const created = await addTrack(bridge, TRACK_TYPES[t.type]);
            steps.push({ step: 'create', ok: true, result: { created } });
            const name = await applyStyle(bridge, steps, created, { name: t.name, pan: t.pan });
            if (name === t.name) made.add(t.name);
          }
        } catch (e) {
          steps.push({ step: 'create', ok: false, error: errorMessage(e) });
        }
        created.push({ track: t.name, ok: steps.every((s) => s.ok), steps });
      }

      const folders: GroupReport[] = [];
      for (const f of plan.folders) {
        // One call: create the folder (if new) and move the tracks into it.
        const tracks = [...f.tracks.filter((t) => made.has(t)), ...f.existingTracks];
        try {
          if (tracks.length) await bridge.call('moveToFolder', { folder: f.name, tracks, create: !f.exists });
          // Tracks take the folder's colour (Studio Pro: track colour follows folder).
          folders.push({ name: f.name, ok: true, created: !f.exists && tracks.length > 0, tracks });
        } catch (e) {
          folders.push({ name: f.name, ok: false, created: false, tracks, error: errorMessage(e) });
        }
      }
      const buses: GroupReport[] = [];
      for (const b of plan.buses) {
        buses.push(
          await runGroup(
            b,
            made,
            () => bridge.call('addBus', { name: b.name }),
            (tracks) => bridge.call('routeToBus', { bus: b.name, tracks }),
          ),
        );
      }

      const ok = created.every((c) => c.ok) && folders.every((f) => f.ok) && buses.every((b) => b.ok);
      return { ok, created: made.size, tracks: created, folders, buses };
    },
  });

/** The layout as the user will see it in Studio Pro: one line per folder or loose track. */
function previewLines(plan: LayoutPlan): string[] {
  const lines: string[] = [];
  const done = new Set<string>();
  for (const t of plan.tracks) {
    if (!t.folder) {
      lines.push(`${t.name}  (${t.type}${t.pan ? `, pan ${t.pan}` : ''})`);
      continue;
    }
    if (done.has(t.folder)) continue;
    done.add(t.folder);
    const members = plan.tracks.filter((m) => m.folder === t.folder);
    const bus = members.find((m) => m.bus)?.bus;
    lines.push(`${t.folder}/  ${members.map((m) => `${m.name}${m.pan ? ` (${m.pan})` : ''}`).join(', ')}${bus ? `  → ${bus}` : ''}`);
  }
  return lines;
}

/** The plan in a compact shape for the AI to show the user. */
function summary(plan: LayoutPlan) {
  return {
    tracks: plan.tracks.map((t) => ({ name: t.name, type: t.type, pan: t.pan, folder: t.folder, bus: t.bus })),
    folders: plan.folders.map((f) => ({ name: f.name, new: !f.exists, tracks: [...f.existingTracks, ...f.tracks] })),
    buses: plan.buses.map((b) => ({ name: b.name, new: !b.exists, tracks: [...b.existingTracks, ...b.tracks] })),
  };
}
