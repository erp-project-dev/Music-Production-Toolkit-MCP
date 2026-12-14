// Track appearance through the mixer channel: name and pan; colour is read-only.
// Not on Studio Pro's undo stack: results carry `before` so they can be reverted.

mpmRegister('channels', (args, ctx) => {
  const all = mpmChannels(ctx.component);
  if (mpmIsFail(all)) return all;
  const typeParam = PreSonus.ParamID.kChannelType;
  return all.map((c) => ({
    index: c.index,
    label: c.label,
    type: typeParam === undefined ? null : mpmReadParam(c.el, typeParam),
    color: mpmHex(mpmReadParam(c.el, mpmColorParam())),
  }));
});

// { track, name }
mpmRegister('setName', (args, ctx) => {
  const name = mpmText(args.name);
  if (!name) return mpmFail('name must be a non-empty string');
  const hits = mpmChannelsNamed(ctx.component, args.track);
  if (mpmIsFail(hits)) return hits;
  for (const c of hits) c.el.setParamValue(PreSonus.ParamID.kLabel, name);
  return { before: args.track, after: name, channels: hits.length };
});

// { track, pan }   pan: -100 (hard left) … 0 (centre) … 100 (hard right).
// Studio Pro's pan parameter runs 0..1 with 0.5 as centre.
mpmRegister('setPan', (args, ctx) => {
  const pan = args.pan;
  if (typeof pan !== 'number' || pan < -100 || pan > 100) return mpmFail('pan must be a number from -100 (left) to 100 (right)');
  const id = PreSonus.ParamID.kPan;
  if (id === undefined) return mpmFail('pan is not exposed to scripts on this Studio Pro version');
  const hits = mpmChannelsNamed(ctx.component, args.track);
  if (mpmIsFail(hits)) return hits;
  const toPan = (v: unknown) => (typeof v === 'number' ? Math.round(v * 200 - 100) : null);
  const before = toPan(mpmReadParam(hits[0].el, id));
  for (const c of hits) c.el.setParamValue(id, (pan + 100) / 200);
  return { track: args.track, before: before, after: toPan(mpmReadParam(hits[0].el, id)) };
});
