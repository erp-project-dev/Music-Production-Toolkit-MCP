interface MptMidiNote {
  pitch: number;
  beat: number;
  length: number;
  velocity: number;
  muted: boolean;
  channel: number | null;
  hostVelocity: number;
}
interface MptMidiPart {
  part: number;
  name: string;
  startBeat: number;
  endBeat: number;
  offset: number;
  looped: boolean;
  notes: MptMidiNote[];
}
interface MptMidiState {
  track: string;
  outputPort: string | null;
  parts: MptMidiPart[];
}
interface MptMidiAccess {
  track: HostTrack;
  events: HostMusicPart[];
  noteEvents: HostMusicNote[][];
  state: MptMidiState;
}
interface MptMidiFailure extends MptResult {
  error: string;
}
