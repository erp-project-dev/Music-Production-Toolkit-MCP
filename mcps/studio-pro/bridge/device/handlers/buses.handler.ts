// Buses: create a named bus channel, and route tracks into it.

// { name }   Runs Console/Add Bus Channel, finds the channel it made, names it.
mpmRegister('addBus', (args, ctx) => {
  const name = mpmText(args.name);
  if (!name) return mpmFail('name must be a non-empty string');
  const before = mpmChannels(ctx.component);
  if (mpmIsFail(before)) return before;
  if (before.some((c) => c.label === name)) return mpmFail(`a channel named ${name} already exists`);
  const r = mpmCommand('Console', 'Add Bus Channel');
  if (mpmIsFail(r)) return r;
  const after = mpmChannels(ctx.component);
  if (mpmIsFail(after)) return after;
  const known = before.map((c) => c.label);
  const added = after.filter((c) => known.indexOf(c.label) < 0);
  const bus = added[0];
  if (added.length !== 1 || !bus) return mpmFail(`Studio Pro ran Add Bus Channel but ${added.length} new channels appeared`);
  bus.el.setParamValue(PreSonus.ParamID.kLabel, name);
  return { bus: name, createdAs: bus.label };
});

// { bus, tracks: [names] }   Sends each track's output to the bus. One undo step.
mpmRegister('routeToBus', (args, ctx) => {
  const bus = mpmText(args.bus);
  if (!bus) return mpmFail('bus must be a non-empty string');
  const tracks = Array.isArray(args.tracks) ? args.tracks.filter((t): t is string => typeof t === 'string') : [];
  if (!tracks.length) return mpmFail('tracks: one or more track names');
  const results = mpmRunTask(
    ctx,
    tracks.map((t) => ({ op: 'route', channel: t, to: bus })),
  );
  if (mpmIsFail(results)) return results;
  const routed: string[] = [];
  const failed: { track: unknown; error: unknown }[] = [];
  results.forEach((r, i) => {
    if (typeof r.error === 'string') failed.push({ track: tracks[i], error: r.error });
    else routed.push(tracks[i] || '');
  });
  return failed.length
    ? mpmFail(`routing to ${bus} failed for: ${failed.map((f) => `${f.track} (${f.error})`).join(', ')}`)
    : { bus: bus, routed: routed };
});
