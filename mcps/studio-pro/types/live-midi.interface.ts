/** Server composition contract: a DAW supplies live MIDI access to plugins. */
export interface LiveMidiNote {
  pitch: number;
  beat: number;
  length: number;
  velocity: number;
  muted: boolean;
  channel: number | null;
  hostVelocity: number;
}
export interface LiveMidiPart {
  part: number;
  name: string;
  startBeat: number;
  endBeat: number;
  offset: number;
  looped: boolean;
  notes: LiveMidiNote[];
}
export interface LiveMidiState {
  track: string;
  outputPort: string | null;
  parts: LiveMidiPart[];
}
/** Where the DAW says the song starts (its convention, e.g. bar 2 after an empty lead-in bar). */
export interface SongStart {
  bar: number;
  /** Absolute quarter-note beat from song beat 0. */
  beat: number;
}
export interface LiveMidiSnapshot {
  song: { id: string; title: string | null; fileUrl: string | null };
  state: LiveMidiState;
  revision: string;
  /** null when the DAW could not work it out: ask the user where to start. */
  songStart?: SongStart | null;
}
export interface LiveMidiEdit {
  track: string;
  expectedRevision: string;
  operation: 'create-part' | 'replace-part' | 'add-notes' | 'replace-range';
  part?: number | undefined;
  partName?: string | undefined;
  startBeat: number;
  endBeat: number;
  notes: { pitch: number; beat: number; length: number; velocity: number }[];
  dryRun: boolean;
}
export interface LiveMidiResult {
  ok: boolean;
  confirmed: boolean;
  dryRun: boolean;
  backup: string | null;
  after: LiveMidiSnapshot;
  rolledBack?: boolean;
  error?: string | undefined;
}
export interface LiveMidiHost {
  id: string;
  read(track: string): Promise<LiveMidiSnapshot>;
  apply(edit: LiveMidiEdit): Promise<LiveMidiResult>;
}
