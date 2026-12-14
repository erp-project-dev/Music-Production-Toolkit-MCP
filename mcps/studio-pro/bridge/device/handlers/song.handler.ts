// Song settings: tempo (the transport panel's "tempo" parameter) and menu
// commands that take arguments (Insert Key / Time Signature). Arguments are
// given as numbers or strings; the server checks them before they get here,
// because a command missing an argument opens its dialog and blocks the bridge.

function mpmIsParamOwner(v: unknown): v is HostParamOwner {
  return mpmIsObject(v) && 'findParameter' in v && typeof v.findParameter === 'function';
}

function mpmTransportPanel(): HostParamOwner | null {
  const tp = mpmHostObject('://hostapp/DocumentManager/ActiveDocument/Environment/TransportPanel');
  return mpmIsParamOwner(tp) ? tp : null;
}

function mpmParamState(owner: HostParamOwner, name: string): { value: unknown; text: string | null } | null {
  const p = owner.findParameter ? owner.findParameter(name) : null;
  if (!p) return null;
  return { value: mpmGet(p, 'value') ?? null, text: p.string === undefined || p.string === null ? null : String(p.string) };
}

mpmRegister('songSettings', () => {
  const tp = mpmTransportPanel();
  if (!tp) return mpmFail('no song open');
  const names = ['tempo', 'timeSignature', 'numerator', 'denominator', 'keySignature', 'key', 'scale', 'globalTransposition'];
  const out: { [name: string]: { value: unknown; text: string | null } | null } = {};
  for (const n of names) out[n] = mpmParamState(tp, n);
  return out;
});

// { bpm }: sets the tempo at the playhead's tempo segment (the only one in a new song).
mpmRegister('setTempo', (args) => {
  if (!mpmActiveDocument() || !mpmTrackList()) return mpmFail('no song open');
  const tp = mpmTransportPanel();
  if (!tp?.findParameter) return mpmFail('no song open');
  const p = tp.findParameter('tempo');
  if (!p || typeof p.setValue !== 'function') return mpmFail('tempo parameter not available');
  const bpm = args.bpm;
  const min = typeof p.min === 'number' ? p.min : 1;
  const max = typeof p.max === 'number' ? p.max : 999;
  if (typeof bpm !== 'number' || !isFinite(bpm) || bpm <= 0 || bpm < min || bpm > max)
    return mpmFail(`bpm must be a positive number from ${min} to ${max}`);
  const before = mpmGet(p, 'value') ?? null;
  if (typeof before !== 'number' || !isFinite(before)) return mpmFail('tempo cannot be read before changing it');
  p.setValue(bpm, true);
  const after = mpmGet(p, 'value');
  if (typeof after !== 'number' || !isFinite(after) || Math.abs(after - bpm) > 0.000001)
    return mpmFail('Studio Pro did not confirm the requested tempo; it may have changed, inspect the transport');
  return { before: before, after: after };
});

// { category, name }: the argument names a command takes (to call it without a dialog).
mpmRegister('commandInfo', (args) => {
  const category = mpmText(args.category),
    name = mpmText(args.name);
  if (!category || !name) return mpmFail('category and name are required');
  const c = Host.GUI.Commands.findCommand(category, name);
  if (!c) return mpmFail(`unknown command: ${category}/${name}`);
  const a = mpmIsObject(c) && 'arguments' in c ? c.arguments : null;
  return { category: category, name: name, arguments: a === null || a === undefined ? null : String(a) };
});

// { category, name, args: [name, value, …] }: runs a command with its arguments.
mpmRegister('commandWithArgs', (args) => {
  const category = mpmText(args.category),
    name = mpmText(args.name);
  if (!category || !name) return mpmFail('category and name are required');
  const list = args.args;
  if (!Array.isArray(list) || list.length === 0 || list.length % 2 !== 0) return mpmFail('args must be [name, value, …]');
  const pairs: (string | number)[] = [];
  for (const v of list) {
    if (typeof v !== 'string' && typeof v !== 'number') return mpmFail('args must be strings and numbers');
    pairs.push(v);
  }
  const cmds = Host.GUI.Commands;
  if (!cmds.findCommand(category, name)) return mpmFail(`unknown command: ${category}/${name}`);
  if (typeof Host.Attributes !== 'function') return mpmFail('Host.Attributes not available');
  return { executed: !!cmds.interpretCommand(category, name, false, Host.Attributes(pairs)) };
});
