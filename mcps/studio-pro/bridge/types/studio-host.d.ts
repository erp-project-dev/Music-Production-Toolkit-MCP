// Interfaces of Studio Pro's script engine (control surfaces and edit tasks).
//
// The host API is undocumented. Everything we have not proven to always exist
// is declared optional (`?`), so the compiler forces a check before each call:
// calling a missing host member pops a modal error dialog in Studio Pro.
// Values the host hands back whose type is not guaranteed are `unknown`.

type ParamId = string | number;

/** Opaque URL object made by Host.Url(). */
interface HostUrl {
  readonly __hostUrl?: never;
}

interface HostTextReader {
  readLine(): string | null;
  close(): void;
}
interface HostTextWriter {
  writeString(text: string): void;
  close(): void;
}

// ---- song ---------------------------------------------------------------------

/** A track as scripts see it. Properties are read defensively. */
interface HostTrack {
  readonly name?: unknown;
  readonly mediaType?: unknown;
  readonly isFolder?: unknown;
  readonly color?: unknown;
  readonly channel?: unknown;
  createIterator?(): HostIterator<HostMusicPart> | null;
}

interface HostIterator<T> {
  done?(): boolean;
  next?(): T | null;
}
interface HostMediaTime {
  musical?: number;
  seconds?: number;
}
interface HostMusicNote {
  readonly pitch?: unknown;
  readonly velocity?: unknown;
  readonly channel?: unknown;
  readonly isMuted?: unknown;
  readonly startTime?: HostMediaTime;
  readonly endTime?: HostMediaTime;
}
interface HostMusicPart {
  readonly name?: unknown;
  readonly timeFormat?: unknown;
  readonly offset?: unknown;
  readonly loopEnabled?: unknown;
  readonly isLooped?: unknown;
  readonly startTime?: HostMediaTime;
  readonly endTime?: HostMediaTime;
  createSequenceIterator?(): HostIterator<HostMusicNote> | null;
}
interface HostMusicFunctions {
  executeImmediately?: boolean | undefined;
  createEvent?(type: 'Note'): HostMusicNote | null;
  insertEvent?(part: HostMusicPart, note: HostMusicNote): unknown;
  deleteEvent?(note: HostMusicNote): unknown;
  modifyPitch?(note: HostMusicNote, pitch: number): unknown;
  modifyVelocity?(note: HostMusicNote, velocity: number): unknown;
  resizeEvent?(note: HostMusicNote, length: number): unknown;
  moveEvent?(note: HostMusicNote, beatFromPartStart: number): unknown;
  muteEvent?(note: HostMusicNote, muted: boolean): unknown;
  freezeVelocity?(note: HostMusicNote): unknown;
}

interface HostTrackList {
  readonly numTracks: number;
  getTrack(index: number): HostTrack | null;
  getInsertPosition?(): number;
}

interface HostDocument {
  readonly title?: unknown;
  readonly path?: { readonly url?: unknown };
}

// ---- control surface ----------------------------------------------------------

interface HostParam {
  readonly name?: string;
}

/** A song-level parameter (e.g. the transport panel's tempo). */
interface HostValueParam {
  readonly value?: unknown;
  readonly string?: unknown;
  readonly min?: unknown;
  readonly max?: unknown;
  setValue?(value: number, notify: boolean): void;
  fromString?(value: string): unknown;
}

interface HostParamOwner {
  findParameter?(name: string): HostValueParam | null;
}

interface HostChannelElement {
  isConnected(): boolean;
  getParamValue(id: ParamId): unknown;
  setParamValue(id: ParamId, value: unknown): void;
}

interface HostChannelBank {
  getElement(index: number): HostChannelElement | null;
}

/** The surface model built from MpmSurface.xml (mixer → channels). */
interface HostSurfaceModel {
  readonly root: { find(name: 'mixer'): { find(name: 'channels'): HostChannelBank } };
}

interface HostComponent {
  readonly model?: HostSurfaceModel;
  readonly paramList: { addParam(name: string): HostParam };
}

// ---- mixer console (edit tasks) -------------------------------------------------

/** A console channel as edit tasks see it (track channels, buses, outputs). */
interface HostConsoleChannel {
  readonly label?: unknown;
  readonly name?: unknown;
  readonly mediaType?: unknown;
  /** The channel's input, what another channel's output is connected to. */
  readonly input?: unknown;
}

interface HostChannelList {
  readonly numChannels?: number;
  readonly count?: number;
  getChannel?(index: number): HostConsoleChannel | null;
  at?(index: number): HostConsoleChannel | null;
}

interface HostMixerConsole {
  getChannelList?(kind: number): HostChannelList | null;
}

interface HostDeviceEditFunctions {
  connectChannel?(source: HostConsoleChannel, destination: unknown): void;
}
/** MusicPartFunctions: addInstrumentTrack(name) adds an empty, named instrument track. */
interface HostMusicPartFunctions {
  executeImmediately?: boolean | undefined;
  addInstrumentTrack?(name: string): unknown;
  addMusicPart?(start: HostMediaTime, end: HostMediaTime, track: HostTrack): HostMusicPart | null;
}

// ---- edit tasks -----------------------------------------------------------------

interface HostTaskFunctions {
  beginMultiple?(name: string): unknown;
  endMultiple?(cancel: boolean): unknown;
  isJournalEnabled?(): number;
  readonly root?: {
    createIterator?(): HostIterator<HostTrack> | null;
    readonly environment?: { find?(name: string): HostMixerConsole | null };
    createFunctions?(name: string): (HostDeviceEditFunctions & HostMusicPartFunctions & HostMusicFunctions) | null;
  };
  executeImmediately?: boolean;
  addTrack?(type: string, index: number, name: string): HostTrack | null;
  moveToFolder?(folder: HostTrack, track: HostTrack): void;
  newMediaTime?(): HostMediaTime | null;
  renameEvent?(part: HostMusicPart, name: string): unknown;
  makeIndependent?(part: HostMusicPart): unknown;
}

interface HostFolderModel {
  isExpanded?(folder: HostTrack): boolean;
  toggleExpand?(folder: HostTrack): void;
}

interface HostTaskContext {
  readonly functions?: HostTaskFunctions;
  readonly mainTrackList?: HostTrackList;
  readonly editor?: { readonly model?: { readonly folders?: HostFolderModel } } | null;
}

// ---- globals ----------------------------------------------------------------------

declare function include_file(path: string): void;

declare const Host: {
  Console: { writeLine(text: string): void };
  Url(url: string): HostUrl;
  IO: {
    File(url: HostUrl): { exists(): boolean };
    openTextFile(url: HostUrl, encoding: string): HostTextReader | null;
    createTextFile(url: HostUrl, encoding: string): HostTextWriter | null;
  };
  Objects: { getObjectByUrl(url: string): unknown };
  GUI: {
    Commands: {
      findCommand(category: string, name: string): unknown;
      interpretCommand(category: string, name: string, checkOnly?: boolean, args?: unknown): boolean;
    };
  };
  /** Builds command arguments from [name, value, name, value, …]. May be missing. */
  Attributes?: (pairs: readonly (string | number)[]) => unknown;
  Interfaces: { IEditTask: unknown };
  Results: { kResultOk: number };
};

declare namespace PreSonus {
  const TimeFormat: { readonly kMusical?: number } | undefined;
  const ParamID: { readonly kLabel: ParamId; readonly kColor?: ParamId; readonly kChannelType?: ParamId; readonly kPan?: ParamId };
  class ControlSurfaceDevice {}
  class ControlSurfaceComponent {
    hostComponent: HostComponent;
    onInit(hostComponent: HostComponent): void;
    onExit(): void;
    paramChanged(param: HostParam): void;
  }
}

/** Generated by the installer (MpmConfig.js / MpmTaskConfig.js). */
interface MpmBridgeConfig {
  readonly mailbox: string;
}
declare const MpmConfig: MpmBridgeConfig | undefined;
declare const MpmTaskConfig: MpmBridgeConfig;
