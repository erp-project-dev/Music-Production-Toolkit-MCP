// A fake Studio Pro that runs the real bridge, bundled exactly as the installer
// ships it (setup/bridge-bundle.ts),
// in node:vm, with an in-memory song and a real mailbox folder on disk.
// It models only what the scripts touch; behaviour is taken from the notes of
// the original bridge (channel label/colour rename the track, folders via the
// edit task, buses through Console/Add Bus Channel, routing via connectChannel).
// It proves our wiring, not Studio Pro's behaviour.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';

import { bundle } from '../../setup/bridge-bundle.ts';
import { bridgeDist } from '../../setup/installer.ts';

/** The files Studio Pro would find next to the script, as the installer writes them. */
const SHIPPED: Readonly<Record<string, string>> = {
  'MpmComponent.js': 'device/MpmComponent.js',
  'MpmTrackTask.js': 'task/MpmTrackTask.js',
};

export interface FakeTrack {
  name: string;
  mediaType: 'Audio' | 'Music' | null;
  /** Studio Pro 8 reports folders as 1, other tracks as false. */
  isFolder: boolean | 1;
  color: number;
  /** Normalised 0..1 as Studio Pro holds it (0.5 = centre). */
  pan: number;
  folder: string | null;
  /** The channel this one's output goes to (a bus name), if routed. */
  output: string | null;
  stereo?: boolean;
  midiParts?: FakeMidiPart[];
  midiOutputPort?: string | null;
}

export class FakeMidiNote {
  pitch = 60;
  beat = 0;
  length = 1;
  velocity = 0.5;
  channel = 0;
  isMuted = false;
  parent: FakeMidiPart | null = null;
  get startTime() {
    return { musical: this.beat };
  }
  get endTime() {
    return { musical: this.beat + this.length };
  }
}
export class FakeMidiPart {
  timeFormat = 2;
  offset = 0;
  loopEnabled = false;
  notes: FakeMidiNote[] = [];
  name: string;
  start: number;
  end: number;
  constructor(name: string, start: number, end: number) {
    this.name = name;
    this.start = start;
    this.end = end;
  }
  get startTime() {
    return { musical: this.start };
  }
  get endTime() {
    return { musical: this.end };
  }
  createSequenceIterator() {
    return fakeIterator(this.notes);
  }
}
function fakeIterator<T>(items: readonly T[]) {
  let index = 0;
  const copy = [...items];
  return { done: () => index >= copy.length, next: () => copy[index++] ?? null };
}

/** A bus channel: on the console, not in the track list. */
export type FakeBus = Omit<FakeTrack, 'folder' | 'mediaType' | 'isFolder'>;

export interface FakeStudioOptions {
  midiCreatePartUnavailable?: boolean;
  midiMakeIndependentUnavailable?: boolean;
  midiDeleteUnavailable?: boolean;
  midiFailAfterNote?: number;
  midiIgnoreMoves?: boolean;
  midiIgnoreVelocity?: boolean;
  failMidiBackup?: boolean;
  midiTransactionsUnavailable?: boolean;
  midiJournalDisabled?: boolean;
  playing?: boolean;
  recording?: boolean;
  musicalTimeFormat?: boolean;
  /** Studio Pro 8 has no PreSonus.TimeFormat; older hosts may. */
  timeFormatEnum?: boolean;
  markerRecallCommands?: boolean;
  markerParser?: boolean;
  ignoreMarkerLocate?: boolean;
  rejectMarkerAt?: number;
  failCursorRestore?: boolean;
  barSeconds?: (bar: number) => number;
  songOpen?: boolean;
  tempoParam?: boolean;
  ignoreTempoWrites?: boolean;
  keyCommand?: boolean;
  commandAttributes?: boolean;
  rejectKeyCommand?: boolean;
  panParam?: boolean;
  /** Folders shown collapsed: like Studio Pro, their tracks drop out of the scripts' track list. */
  collapsed?: string[];
}

/** What the test needs from the scripts once loaded. */
interface ScriptComponent {
  onInit(host: object): void;
  paramChanged(param: object): void;
}
interface ScriptTask {
  performEdit(context: object): number;
}

function isComponent(v: unknown): v is ScriptComponent {
  return (
    typeof v === 'object' &&
    v !== null &&
    'onInit' in v &&
    typeof v.onInit === 'function' &&
    'paramChanged' in v &&
    typeof v.paramChanged === 'function'
  );
}
function isTask(v: unknown): v is ScriptTask {
  return typeof v === 'object' && v !== null && 'performEdit' in v && typeof v.performEdit === 'function';
}

/** Calls a global factory function the scripts defined, and checks what it returns. */
function construct<T>(ctx: vm.Context, factory: string, guard: (v: unknown) => v is T): T {
  const made: unknown = vm.runInContext(`${factory}()`, ctx);
  if (!guard(made)) throw new Error(`${factory}() did not return the expected object`);
  return made;
}

export function fakeStudio(mailboxDir: string, opts: FakeStudioOptions = {}) {
  const document = { title: 'Fake Song', path: { url: 'file:///fake.song' } };
  const markers: { name: string; bar: number; seconds: number }[] = [];
  const initialCursor = 3.25;
  let cursor = initialCursor;
  let cursorBar = 1;
  const secondsAtBar = opts.barSeconds ?? ((bar: number) => (bar - 1) * 2);
  const positionParam = {
    get value() {
      return cursor;
    },
    get string() {
      return `${cursorBar}.1.1.0`;
    },
    setValue: (seconds: number): void => {
      if (!(opts.failCursorRestore && seconds === initialCursor)) cursor = seconds;
    },
    ...(opts.markerParser === false
      ? {}
      : {
          fromString: (value: string): void => {
            if (opts.ignoreMarkerLocate) return;
            cursorBar = Number(value.split('.')[0]);
            cursor = secondsAtBar(cursorBar);
          },
        }),
  };
  let tempo = 120;
  const keySignatures: { key: string; bar: number }[] = [];
  const tempoParam = {
    get value() {
      return tempo;
    },
    min: 10,
    max: 400,
    setValue: (bpm: number): void => {
      if (!opts.ignoreTempoWrites) tempo = bpm;
    },
  };
  const tracks: FakeTrack[] = [];
  const buses: FakeBus[] = [];
  const blank = { color: 0xff808080 | 0, pan: 0.5, folder: null, output: null };
  const toPath = (url: string) => url.replace(/^file:\/\//, '');
  const mailboxUrl = `file://${mailboxDir}/`;
  const visible = () => tracks.filter((t) => !(t.folder && (opts.collapsed ?? []).includes(t.folder)));
  // Like Studio Pro, a track object reports its colour as ABGR (the channel's
  // colour param is ARGB). One proxy per track, so identity checks still hold.
  const swap = (c: number) => (c & 0xff00ff00) | ((c & 0xff) << 16) | ((c >> 16) & 0xff);
  const proxies = new WeakMap<FakeTrack, FakeTrack>();
  const asSeen = (t: FakeTrack): FakeTrack => {
    let p = proxies.get(t);
    if (!p) {
      p = new Proxy(t, {
        get: (target, key, recv) =>
          key === 'color'
            ? swap(target.color)
            : key === 'createIterator'
              ? () => fakeIterator(target.midiParts ?? [])
              : key === 'channel' && target.mediaType === 'Music'
                ? { findParameter: (name: string) => (name === 'outputPort' ? { string: target.midiOutputPort ?? '' } : null) }
                : Reflect.get(target, key, recv),
      });
      proxies.set(t, p);
    }
    return p;
  };
  const list = {
    get numTracks() {
      return visible().length;
    },
    getTrack: (i: number): FakeTrack | null => {
      const t = visible()[i];
      return t ? asSeen(t) : null;
    },
  };
  const add = (t: Partial<FakeTrack>): boolean => {
    const n = tracks.filter((x) => !x.isFolder).length + 1;
    tracks.push({ name: `Track ${n}`, mediaType: 'Audio', isFolder: false, ...blank, ...t });
    return true;
  };

  // Mixer channels: one per audio track (an empty instrument track has none),
  // then the buses; params bound to them.
  const channels = (): FakeBus[] => [...tracks.filter((x) => x.mediaType === 'Audio'), ...buses];
  const channelEl = (t: FakeBus) => ({
    isConnected: () => true,
    getParamValue: (id: string): unknown =>
      id === 'label' ? t.name : id === 'color' ? t.color : id === 'pan' ? t.pan : id === 'type' ? 1 : undefined,
    setParamValue: (id: string, v: unknown): void => {
      if (id === 'label' && typeof v === 'string') t.name = v;
      else if (id === 'color' && typeof v === 'number') t.color = v;
      else if (id === 'pan' && typeof v === 'number') t.pan = v;
    },
  });
  const bank = {
    getElement: (i: number) => {
      const t = channels()[i];
      return t ? channelEl(t) : null;
    },
  };
  const model = { root: { find: () => ({ find: () => bank }) } };

  let madeNotes = 0;
  const musicFunctions = {
    executeImmediately: false,
    createEvent: (_type: string): FakeMidiNote | null =>
      opts.midiFailAfterNote !== undefined && madeNotes++ >= opts.midiFailAfterNote ? null : new FakeMidiNote(),
    insertEvent: (part: FakeMidiPart, note: FakeMidiNote): void => {
      note.parent = part;
      note.beat = part.start;
      part.notes.push(note);
    },
    modifyPitch: (note: FakeMidiNote, pitch: number): void => {
      note.pitch = pitch;
    },
    modifyVelocity: (note: FakeMidiNote, velocity: number): void => {
      if (!opts.midiIgnoreVelocity) note.velocity = velocity;
    },
    resizeEvent: (note: FakeMidiNote, length: number): void => {
      note.length = length;
    },
    moveEvent: (note: FakeMidiNote, beat: number): void => {
      // A trimmed part shifts its content by -offset; the bridge must correct for it.
      if (!opts.midiIgnoreMoves) note.beat = (note.parent?.start ?? 0) - (note.parent?.offset ?? 0) + beat;
    },
    muteEvent: (note: FakeMidiNote, muted: boolean): void => {
      note.isMuted = muted;
    },
    ...(opts.midiDeleteUnavailable
      ? {}
      : {
          deleteEvent: (note: FakeMidiNote): void => {
            const notes = note.parent?.notes;
            if (notes) {
              const at = notes.indexOf(note);
              if (at >= 0) notes.splice(at, 1);
            }
          },
        }),
  };
  const partFunctions = {
    executeImmediately: false,
    addInstrumentTrack: (trackName: string): object => {
      add({ name: trackName, mediaType: 'Music' });
      return {};
    },
    ...(opts.midiCreatePartUnavailable
      ? {}
      : {
          addMusicPart: (from: { musical: number }, to: { musical: number }, track: FakeTrack): FakeMidiPart => {
            const part = new FakeMidiPart(track.name, from.musical, to.musical);
            (track.midiParts ??= []).push(part);
            return part;
          },
        }),
  };
  const midiTransactions: ('begin' | 'commit' | 'cancel')[] = [];
  let midiRollback: (() => void) | null = null;
  const taskContext = {
    mainTrackList: list,
    editor: null,
    functions: {
      executeImmediately: false,
      ...(opts.midiTransactionsUnavailable
        ? {}
        : {
            isJournalEnabled: () => (opts.midiJournalDisabled ? 0 : 1),
            beginMultiple: (_name: string): void => {
              midiTransactions.push('begin');
              const saved = tracks.map((track) => ({
                track,
                parts: (track.midiParts ?? []).map((part) => ({
                  part,
                  name: part.name,
                  start: part.start,
                  end: part.end,
                  offset: part.offset,
                  timeFormat: part.timeFormat,
                  loopEnabled: part.loopEnabled,
                  notes: part.notes.map((old) =>
                    Object.assign(new FakeMidiNote(), {
                      pitch: old.pitch,
                      beat: old.beat,
                      length: old.length,
                      velocity: old.velocity,
                      channel: old.channel,
                      isMuted: old.isMuted,
                      parent: part,
                    }),
                  ),
                })),
              }));
              midiRollback = () => {
                for (const t of saved)
                  t.track.midiParts = t.parts.map((p) => {
                    Object.assign(p.part, {
                      name: p.name,
                      start: p.start,
                      end: p.end,
                      offset: p.offset,
                      timeFormat: p.timeFormat,
                      loopEnabled: p.loopEnabled,
                      notes: p.notes,
                    });
                    return p.part;
                  });
              };
            },
            endMultiple: (cancel: boolean): void => {
              midiTransactions.push(cancel ? 'cancel' : 'commit');
              if (cancel) midiRollback?.();
              midiRollback = null;
            },
          }),
      newMediaTime: () => ({ musical: 0, seconds: 0 }),
      renameEvent: (part: FakeMidiPart, name: string): void => {
        part.name = name;
      },
      ...(opts.midiMakeIndependentUnavailable
        ? {}
        : {
            makeIndependent: (part: FakeMidiPart): void => {
              part.notes = part.notes.map((old) =>
                Object.assign(new FakeMidiNote(), {
                  pitch: old.pitch,
                  beat: old.beat,
                  length: old.length,
                  velocity: old.velocity,
                  channel: old.channel,
                  isMuted: old.isMuted,
                  parent: part,
                }),
              );
            },
          }),
      addTrack: (type: string, _at: number, name: string): FakeTrack => {
        const folder: FakeTrack = { name, mediaType: null, isFolder: type === 'FolderTrack' ? 1 : false, ...blank, color: 0 };
        tracks.push(folder);
        return folder;
      },
      moveToFolder: (folder: FakeTrack, t: FakeTrack): void => {
        t.folder = folder.name;
      },
      root: {
        createIterator: () => fakeIterator(tracks.map(asSeen)),
        environment: {
          find: (name: string) =>
            name !== 'MixerConsole'
              ? null
              : {
                  getChannelList: () => {
                    const list = channels().map((c) => ({ label: c.name, mediaType: 'Audio', input: { owner: c }, ch: c }));
                    return { numChannels: list.length, getChannel: (i: number) => list[i] ?? null };
                  },
                },
        },
        createFunctions: (name: string) =>
          name === 'DeviceEditFunctions'
            ? {
                connectChannel: (from: { ch: FakeBus }, input: { owner: FakeBus }): void => {
                  from.ch.output = input.owner.name;
                },
              }
            : name === 'MusicPartFunctions'
              ? partFunctions
              : name === 'MusicFunctions'
                ? musicFunctions
                : null,
      },
    },
  };

  let task: ScriptTask | null = null;
  const commands: Record<string, (args?: unknown) => boolean> = {
    'Marker/Insert Named': (args?: unknown): boolean => {
      if (typeof args !== 'object' || args === null || !('Name' in args) || typeof args.Name !== 'string' || !args.Name)
        throw new Error('named marker command would open a dialog');
      if (opts.rejectMarkerAt === cursorBar) return false;
      markers.push({ name: args.Name, bar: cursorBar, seconds: cursor });
      markers.sort((a, b) => a.seconds - b.seconds);
      return true;
    },
    ...(opts.keyCommand === false
      ? {}
      : {
          'Edit/Insert Key Signature': (args?: unknown): boolean => {
            if (opts.rejectKeyCommand) return false;
            if (
              typeof args !== 'object' ||
              args === null ||
              !('Bar' in args) ||
              !('Key' in args) ||
              typeof args.Bar !== 'number' ||
              typeof args.Key !== 'string'
            )
              throw new Error('key command would open a dialog');
            const existing = keySignatures.find((s) => s.bar === args.Bar);
            if (existing) existing.key = args.Key;
            else keySignatures.push({ bar: args.Bar, key: args.Key });
            return true;
          },
        }),
    'Track/Add Audio Track (mono)': () => add({ stereo: false }),
    'Track/Add Audio Track (stereo)': () => add({ stereo: true }),
    'Track/Add Instrument Track': () => add({ mediaType: 'Music' }),
    'Track/Add Folder Track': () => add({ mediaType: null, isFolder: 1, name: 'Folder' }),
    'Console/Add Bus Channel': () => {
      buses.push({ name: `Bus ${buses.length + 1}`, ...blank });
      return true;
    },
    'Track/MPM Track Edit': () => {
      task?.performEdit(taskContext);
      return task !== null;
    },
  };

  const Host = {
    ...(opts.commandAttributes === false
      ? {}
      : {
          Attributes: (pairs: (string | number)[]): Record<string, unknown> => {
            const attrs: Record<string, unknown> = {};
            for (let i = 0; i < pairs.length; i += 2) attrs[String(pairs[i])] = pairs[i + 1];
            return attrs;
          },
        }),
    Console: { writeLine: () => {} },
    Url: (u: string) => u,
    IO: {
      File: (u: string) => ({ exists: () => existsSync(toPath(u)) }),
      openTextFile: (u: string) => {
        const line = readFileSync(toPath(u), 'utf8').split('\n')[0] ?? '';
        return { readLine: () => line, close() {} };
      },
      createTextFile: (u: string) => {
        let buf = '﻿';
        return {
          writeString: (s: string) => {
            buf += s;
          },
          close: () => {
            if (!(opts.failMidiBackup && /midi-backup-/.test(u))) writeFileSync(toPath(u), buf);
          },
        };
      },
    },
    Objects: {
      getObjectByUrl: (url: string): object | null =>
        url.endsWith('/TrackList')
          ? { mainTrackList: list }
          : url === '://studioapp/DocumentManager'
            ? { activeDocument: opts.songOpen === false ? null : document }
            : url.endsWith('/Environment/TransportPanel') && opts.songOpen !== false
              ? {
                  findParameter: (name: string) => {
                    if (name === 'tempo' && opts.tempoParam !== false) return tempoParam;
                    if (name === 'primaryTime') return positionParam;
                    if (name === 'primaryTimeFormat')
                      return opts.musicalTimeFormat === false ? { value: 0, string: 'Seconds' } : { value: 2, string: 'Bars' };
                    if (name === 'start') return { value: opts.playing ? 1 : 0 };
                    if (name === 'record') return { value: opts.recording ? 1 : 0 };
                    return null;
                  },
                }
              : null,
    },
    GUI: {
      Commands: {
        findCommand: (c: string, n: string) =>
          (c === 'Marker' && /^Recall Marker ([1-9]|1\d|20)$/.test(n) && opts.markerRecallCommands !== false) || commands[`${c}/${n}`]
            ? {}
            : null,
        interpretCommand: (c: string, n: string, checkOnly?: boolean, args?: unknown) => {
          if (c === 'Marker' && n.startsWith('Recall Marker ')) {
            const marker = markers[Number(n.slice('Recall Marker '.length)) - 1];
            if (!marker || opts.markerRecallCommands === false) return false;
            if (!checkOnly) {
              cursor = marker.seconds;
              cursorBar = marker.bar;
            }
            return true;
          }
          return commands[`${c}/${n}`]?.(args) ?? false;
        },
      },
    },
    Interfaces: { IEditTask: 'IEditTask' },
    Results: { kResultOk: 0 },
  };
  class ControlSurfaceComponent {
    hostComponent: object | null = null;
    onInit(hc: object) {
      this.hostComponent = hc;
    }
    onExit() {}
    paramChanged() {}
  }
  const PreSonus = {
    ...(opts.timeFormatEnum ? { TimeFormat: { kMusical: 2 } } : {}),
    ParamID: { kLabel: 'label', kColor: 'color', kChannelType: 'type', ...(opts.panParam === false ? {} : { kPan: 'pan' }) },
    ControlSurfaceComponent,
    ControlSurfaceDevice: class {},
  };

  /** A script context like Studio Pro's: shared globals, include_file next to the caller. */
  function load(config: string): vm.Context {
    const ctx = vm.createContext({ Host, PreSonus, JSON, Math, Date, Object, Array, String, Number });
    const includeFile = (p: string): void => {
      if (p.startsWith('resource://')) return;
      const shipped = SHIPPED[p];
      if (!p.endsWith('Config.js') && !shipped) throw new Error(`the bridge included an unexpected file: ${p}`);
      const code = shipped ? bundle(bridgeDist(), shipped) : config;
      vm.runInContext(code, ctx, { filename: p });
    };
    Object.assign(ctx, { include_file: includeFile });
    return ctx;
  }

  // The edit task, in its own script context as in Studio Pro.
  const taskCtx = load(`var MpmTaskConfig = { mailbox: ${JSON.stringify(mailboxUrl)} };`);
  vm.runInContext('include_file("MpmTrackTask.js")', taskCtx);
  task = construct(taskCtx, 'createMpmTrackTask', isTask);

  // The bridge component.
  const devCtx = load(`var MpmConfig = { mailbox: ${JSON.stringify(mailboxUrl)} };`);
  vm.runInContext('include_file("MpmComponent.js")', devCtx);
  const component = construct(devCtx, 'createMpmComponent', isComponent);
  let tickParam: object = {};
  component.onInit({ model, paramList: { addParam: (name: string) => (tickParam = { name }) } });

  const collapse = (folder: string) => {
    (opts.collapsed ??= []).push(folder);
  };
  return {
    tracks,
    buses,
    keySignatures,
    markers,
    midiTransactions,
    get cursor() {
      return cursor;
    },
    get tempo() {
      return tempo;
    },
    collapse,
    ring: () => component.paramChanged(tickParam),
    addTrack: add,
  };
}
