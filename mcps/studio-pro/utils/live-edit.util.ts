import { MpmError } from '@mpm/core/errors/mpm.error.ts';
import type { MidiNote } from '@mpm/core/midi/midi-file.util.ts';

import type { LiveMidiEdit, LiveMidiHost, LiveMidiNote, LiveMidiSnapshot } from '../types/live-midi.interface.ts';

/** A requested change on a live track (the host still rechecks everything). */
export type LiveEditRequest = Omit<LiveMidiEdit, 'notes' | 'dryRun' | 'partName'> & { notes: readonly MidiNote[] };

/**
 * Guards every live MIDI edit passes before anything is written:
 * a fresh revision, an explicit part/range, no overlapping new part, no unsafe
 * (looped) part, notes inside the range and no note cut by its edges.
 * Returns the unmuted notes the track will still have once the edit is applied.
 */
export function checkLiveEdit(before: LiveMidiSnapshot, edit: LiveEditRequest): LiveMidiNote[] {
  if (before.revision !== edit.expectedRevision) throw new MpmError('NEEDS_INPUT', 'Live MIDI/song/routing changed. Read the track again.');
  if (edit.endBeat <= edit.startBeat) throw new MpmError('INVALID_INPUT', 'The explicit edit range must have positive duration.');
  if (edit.notes.some((n) => n.beat < edit.startBeat || n.beat + n.length > edit.endBeat + 1e-7))
    throw new MpmError('INVALID_INPUT', 'Every note must fit within the absolute song-beat range.');
  const target = edit.part === undefined ? undefined : before.state.parts.find((p) => p.part === edit.part);
  if (edit.operation === 'create-part') {
    if (edit.part !== undefined) throw new MpmError('INVALID_INPUT', 'Creating a part must not select an existing part.');
    if (before.state.parts.some((p) => p.startBeat < edit.endBeat && p.endBeat > edit.startBeat))
      throw new MpmError('ALREADY_EXISTS', 'A MIDI part overlaps the new range. Select that part explicitly to add/edit notes.');
  } else {
    if (!target) throw new MpmError('NEEDS_INPUT', 'Select an existing part number from fender_read_midi.');
    if (target.looped)
      throw new MpmError(
        'NOT_SUPPORTED',
        'The selected part is looped. Turn off its loop in the DAW (or bounce/merge the part), then read the track again.',
      );
    if (edit.startBeat < target.startBeat || edit.endBeat > target.endBeat)
      throw new MpmError('INVALID_INPUT', 'The requested range must fit inside the selected part.');
    if (edit.operation === 'replace-part' && (edit.startBeat !== target.startBeat || edit.endBeat !== target.endBeat))
      throw new MpmError('INVALID_INPUT', 'replace-part requires the complete bounds of the selected part from fender_read_midi.');
    if (edit.operation === 'add-notes' && !edit.notes.length) throw new MpmError('NEEDS_INPUT', 'No notes to add.');
    if (
      (edit.operation === 'replace-range' || edit.operation === 'replace-part') &&
      target.notes.some(
        (n) =>
          (n.beat < edit.startBeat && n.beat + n.length > edit.startBeat + 1e-7) ||
          (n.beat < edit.endBeat && n.beat + n.length > edit.endBeat + 1e-7),
      )
    )
      throw new MpmError('NEEDS_INPUT', 'An existing note crosses the replacement boundary; choose a range preserving whole notes.');
  }
  const replacing = edit.operation === 'replace-part' || edit.operation === 'replace-range';
  return before.state.parts
    .flatMap((p) => p.notes.filter((n) => !(replacing && p.part === edit.part && n.beat >= edit.startBeat && n.beat < edit.endBeat)))
    .filter((n) => !n.muted);
}

export interface LiveEditInput extends LiveEditRequest {
  dryRun?: boolean | undefined;
}

/**
 * The whole live edit after the guards: apply once, then read the track back.
 * A step counts as done only when Studio Pro confirmed it and the read-back
 * matches. Musical checks (map, range, hands) belong to the plugin's MCP, which
 * hands over notes already validated.
 */
export async function applyLiveEdit(host: LiveMidiHost, input: LiveEditInput) {
  const before = await host.read(input.track);
  checkLiveEdit(before, input);
  const result = await host.apply({
    track: input.track,
    expectedRevision: input.expectedRevision,
    operation: input.operation,
    part: input.part,
    // Studio Pro names a new part after its track; ask for that so the read-back finds it.
    partName: input.operation === 'create-part' ? input.track : undefined,
    startBeat: input.startBeat,
    endBeat: input.endBeat,
    notes: input.notes.map(({ pitch, beat, length, velocity }) => ({ pitch, beat, length, velocity })),
    dryRun: input.dryRun === true,
  });
  const start = before.songStart;
  const early = start && input.notes.some((n) => n.beat < start.beat - 1e-7);
  return {
    ...result,
    ...(early
      ? {
          songStartWarning: `Notes before the song start (bar ${start.bar}, beat ${start.beat}). Fine for a pickup or count-in the user asked for; otherwise start at the song start.`,
        }
      : {}),
    written: !result.dryRun && result.confirmed,
    liveDawEdited: !result.dryRun && result.after.revision !== before.revision,
    mayHaveChanged: !result.dryRun && !result.confirmed && !result.rolledBack,
    soundChecked: false,
  };
}
