import { existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

import { MpmError } from '../errors/mpm.error.ts';
import { backupSource, digest, readBounded, writeNewMidi } from '../files/file.util.ts';
import { newMidiPath } from '../files/music-dir.util.ts';

import { beatToBar, encodeNotes, inspectMidi, type MidiNote, replaceNotes, type Timeline, validateTimeline } from './midi-file.util.ts';

export interface MidiWriteInput {
  operation: 'create' | 'replace-range';
  /** Omitted: a new file in the MCP's music folder (see music-dir.util.ts). */
  outputPath?: string | undefined;
  /** File name for that default folder, e.g. "verse groove". */
  name?: string | undefined;
  notes: readonly MidiNote[];
  channel: number;
  ppq?: number | undefined;
  timeline?: Timeline | undefined;
  inputPath?: string | undefined;
  expectedSha256?: string | undefined;
  trackIndex?: number | undefined;
  replaceRange?: { startBeat: number; endBeat: number } | undefined;
  dryRun?: boolean | undefined;
}
export interface Validation {
  valid: boolean;
}

/**
 * Create a new .mid, or replace one explicit range of a track/channel into a
 * DIFFERENT new file (with an exact backup of the source). The instrument
 * validates the notes it asked for and the complete resulting channel; nothing
 * is written if either fails, and existing files are never overwritten.
 * `unchanged` lets the instrument refuse when its evidence changed meanwhile.
 * `mcpId` names the default folder when no outputPath is given.
 */
export function writeMidiFile<V extends Validation>(
  mcpId: string,
  input: MidiWriteInput,
  validate: (notes: readonly MidiNote[], complete: boolean) => V,
  unchanged: () => boolean = () => true,
) {
  const outputPath = input.outputPath ?? newMidiPath(mcpId, input.name);
  if (existsSync(outputPath)) throw new MpmError('ALREADY_EXISTS', 'Output path already exists; choose a new .mid filename.');
  const validation = validate(input.notes, false);
  if (!validation.valid) return { ok: false, written: false, validation };
  let bytes: Buffer;
  let source: Buffer | null = null;
  if (input.operation === 'create') {
    if (input.inputPath || input.expectedSha256 || input.trackIndex !== undefined || input.replaceRange)
      throw new MpmError('INVALID_INPUT', 'Create takes notes/PPQ/timeline, not source edit inputs.');
    if (!input.ppq || !input.timeline)
      throw new MpmError('NEEDS_INPUT', 'Create requires an explicit PPQ and complete tempo/meter maps starting at beat 0.');
    bytes = encodeNotes(input.notes, input.timeline, input.ppq, input.channel - 1);
  } else {
    const range = input.replaceRange;
    if (!input.inputPath || !input.expectedSha256 || input.trackIndex === undefined || !range)
      throw new MpmError('NEEDS_INPUT', 'Edit requires inputPath, expectedSha256, trackIndex and replaceRange.');
    if (resolve(input.inputPath) === resolve(outputPath))
      throw new MpmError('INVALID_INPUT', 'Write an edited copy to a different path; the original is retained.');
    if (range.endBeat <= range.startBeat) throw new MpmError('INVALID_INPUT', 'The replacement range must have positive duration.');
    if (input.timeline) throw new MpmError('INVALID_INPUT', 'Editing preserves source tempo/meter; omit timeline.');
    source = readBounded(input.inputPath, 32 * 1024 * 1024);
    if (digest(source) !== input.expectedSha256)
      throw new MpmError('NEEDS_INPUT', 'Source MIDI changed since it was read. Read it again before editing.');
    const before = inspectMidi(source);
    if (input.ppq !== undefined && input.ppq !== before.ppq) throw new MpmError('INVALID_INPUT', 'Edits must preserve the source PPQ.');
    validateTimeline(before.timeline);
    bytes = replaceNotes(source, input.trackIndex, input.channel - 1, range.startBeat, range.endBeat, input.notes);
    const targetNotes = inspectMidi(bytes).tracks[input.trackIndex]?.notes.filter((n) => n.channel === input.channel) ?? [];
    const complete = validate(targetNotes, true);
    if (!complete.valid) return { ok: false, written: false, validation: complete };
  }
  const { midi: _midi, ...serialized } = inspectMidi(bytes);
  validateTimeline(serialized.timeline);
  const plan = {
    outputPath: resolve(outputPath),
    notes: input.notes.length,
    ppq: serialized.ppq,
    sha256: serialized.sha256,
    positions: input.notes.map((n) => ({ beat: n.beat, ...beatToBar(n.beat, serialized.timeline.meters) })),
    existingEvents: serialized.tracks.map((t) => ({ trackIndex: t.trackIndex, otherEvents: t.otherEvents })),
  };
  if (input.dryRun) return { ok: true, written: false, dryRun: true, plan, validation };
  if (!unchanged()) throw new MpmError('NEEDS_INPUT', 'The instrument evidence changed during validation. Reinspect before writing.');
  let backup: string | null = null;
  if (source && input.inputPath) {
    if (digest(readBounded(input.inputPath, 32 * 1024 * 1024)) !== digest(source))
      throw new MpmError('NEEDS_INPUT', 'Source MIDI changed while preparing the edit. Nothing was replaced.');
    backup = backupSource(input.inputPath, outputPath, source);
  }
  if (!input.outputPath) mkdirSync(dirname(outputPath), { recursive: true });
  const path = writeNewMidi(outputPath, bytes);
  return { ok: true, written: true, path, backup, plan, validation, liveDawEdited: false, soundChecked: false };
}
