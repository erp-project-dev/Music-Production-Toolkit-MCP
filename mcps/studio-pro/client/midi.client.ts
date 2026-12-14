import { createHash } from 'node:crypto';
import { join } from 'node:path';

import { MpmError } from '@mpm/core/errors/mpm.error.ts';

import { mailboxDir } from '../setup/paths.ts';
import type { Bridge } from '../types/bridge.interface.ts';
import type { LiveMidiEdit, LiveMidiHost, LiveMidiResult, LiveMidiSnapshot, SongStart } from '../types/live-midi.interface.ts';
import { songStart } from '../utils/song-start.util.ts';

import { readLiveMidiSchema, songSettingsSchema, writeLiveMidiSchema } from './midi.schema.ts';

export class FenderMidiClient implements LiveMidiHost {
  readonly id = 'fender-studio';
  private readonly bridge: Bridge;
  private readonly dir: string;
  constructor(bridge: Bridge, dir = mailboxDir) {
    this.bridge = bridge;
    this.dir = dir;
  }
  private async current(track: string) {
    const raw = await this.bridge.call('readMidi', { track }, readLiveMidiSchema);
    const revision = createHash('sha256').update(raw.song.id).update(raw.data.stateJson).digest('hex');
    const start = await this.songStart();
    return { raw, snapshot: { song: raw.song, state: raw.data.state, revision, songStart: start } satisfies LiveMidiSnapshot };
  }
  /** The song's start (bar 2) in beats, from the time signature; null when it cannot be read. */
  private async songStart(): Promise<SongStart | null> {
    try {
      const settings = await this.bridge.call('songSettings', {}, songSettingsSchema);
      return songStart(settings);
    } catch {
      return null;
    }
  }
  async read(track: string): Promise<LiveMidiSnapshot> {
    return (await this.current(track)).snapshot;
  }
  async apply(edit: LiveMidiEdit): Promise<LiveMidiResult> {
    const { raw, snapshot } = await this.current(edit.track);
    if (snapshot.revision !== edit.expectedRevision)
      throw new MpmError('NEEDS_INPUT', 'Live MIDI, song or routing changed since inspection. Read the track again before editing.');
    const result = await this.bridge.call(
      'writeMidi',
      { ...edit, songId: snapshot.song.id, expectedState: raw.data.stateJson },
      writeLiveMidiSchema,
    );
    const backup = result.backupFile ? join(this.dir, result.backupFile) : null;
    let after: LiveMidiSnapshot;
    try {
      after = await this.read(edit.track);
    } catch (error) {
      return {
        ok: false,
        confirmed: false,
        dryRun: edit.dryRun,
        backup,
        after: snapshot,
        error: `MIDI may have changed; post-task read-back failed. Inspect the song and recovery snapshot. ${error instanceof Error ? error.message : String(error)}`,
      };
    }
    const persisted = JSON.stringify(after.state) === JSON.stringify(result.data.state) && after.song.id === result.song.id;
    return {
      ok: result.data.ok && persisted,
      confirmed: !edit.dryRun && result.data.confirmed && persisted,
      dryRun: edit.dryRun,
      backup,
      after,
      rolledBack: result.data.rolledBack === true && persisted,
      error: result.data.failure ?? (persisted ? undefined : 'MIDI changed after task read-back. Inspect the song before retrying.'),
    };
  }
}
