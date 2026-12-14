// Access to Studio Pro: the open song, its tracks, mixer channels, commands.
// Everything here checks before it calls (see result.ts).

function mpmConfig(): MpmBridgeConfig | null {
  const cfg = typeof MpmConfig === 'object' ? MpmConfig : null;
  if (!cfg || typeof cfg.mailbox !== 'string' || cfg.mailbox.indexOf('file:///') !== 0) {
    Host.Console.writeLine('music-production-mcp: MpmConfig.js missing or invalid; bridge disabled');
    return null;
  }
  return cfg;
}

// ---- document --------------------------------------------------------------

function mpmHostObject(url: string): unknown {
  try {
    return Host.Objects.getObjectByUrl(url);
  } catch (_) {
    return null;
  }
}

function mpmIsTrackList(v: unknown): v is HostTrackList {
  return mpmIsObject(v) && 'numTracks' in v && typeof v.numTracks === 'number' && 'getTrack' in v && typeof v.getTrack === 'function';
}

function mpmTrackList(): HostTrackList | null {
  const holder = mpmHostObject('://hostapp/DocumentManager/ActiveDocument/TrackList');
  const list = mpmIsObject(holder) && 'mainTrackList' in holder ? holder.mainTrackList : null;
  return mpmIsTrackList(list) ? list : null;
}

function mpmActiveDocument(): HostDocument | null {
  const dm = mpmHostObject('://studioapp/DocumentManager');
  const doc = mpmIsObject(dm) && 'activeDocument' in dm ? dm.activeDocument : null;
  return mpmIsObject(doc) ? doc : null;
}

// A track with takes appears once per visible lane; they are the same object.
function mpmTracks(list: HostTrackList): HostTrack[] {
  const out: HostTrack[] = [];
  for (let i = 0; i < list.numTracks; i++) {
    const t = list.getTrack(i);
    if (t && out.indexOf(t) < 0) out.push(t);
  }
  return out;
}

function mpmTrackName(t: HostTrack): string {
  return mpmText(mpmGet(t, 'name')) || '';
}

function mpmHex(argb: unknown): string | null {
  return typeof argb === 'number' ? `#${(`000000${(argb & 0xffffff).toString(16)}`).slice(-6)}` : null;
}

// Run a menu command, e.g. mpmCommand("Track", "Add Folder Track").
function mpmCommand(category: string, name: string): MpmResult<{ executed: true }> {
  const cmds = Host.GUI.Commands;
  if (!cmds.findCommand(category, name)) return mpmFail(`unknown command: ${category}/${name}`);
  return cmds.interpretCommand(category, name) ? { executed: true } : mpmFail(`${category}/${name} is not available right now`);
}

// ---- mixer channels (through the component's surface bank) -----------------
//
// A track's own name/colour are read-only to scripts, but its mixer channel's
// label/colour are writable and rename/recolour the track too.

function mpmReadParam(el: HostChannelElement, id: ParamId): unknown {
  try {
    const v = el.getParamValue(id);
    return v === undefined ? null : v;
  } catch (_) {
    return null;
  }
}

function mpmChannels(component: PreSonus.ControlSurfaceComponent): MpmResult<MpmChannel[]> {
  const model = component.hostComponent ? component.hostComponent.model : undefined;
  if (!model) return mpmFail('mixer not available (surface model missing)');
  const bank = model.root.find('mixer').find('channels');
  const out: MpmChannel[] = [];
  for (let i = 0; i < 256; i++) {
    const el = bank.getElement(i);
    if (!el?.isConnected()) continue;
    const label = mpmReadParam(el, PreSonus.ParamID.kLabel);
    if (label !== null && String(label) !== '') out.push({ index: i, el: el, label: String(label) });
  }
  return out;
}

// Every channel named `label`. An instrument track can have two (note + audio),
// and both are meant to follow the track, so callers act on all of them.
function mpmChannelsNamed(component: PreSonus.ControlSurfaceComponent, label: unknown): MpmResult<[MpmChannel, ...MpmChannel[]]> {
  const all = mpmChannels(component);
  if (mpmIsFail(all)) return all;
  const hits = all.filter((c) => c.label === label);
  const first = hits[0];
  return first ? [first, ...hits.slice(1)] : mpmFail(`no track/channel named ${label}`);
}

function mpmColorParam(): ParamId {
  return PreSonus.ParamID.kColor || 'color';
}
