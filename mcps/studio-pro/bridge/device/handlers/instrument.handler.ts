// { name }: an empty instrument track, created with its name (see the task's
// instrument.handler.ts). The server confirms it by listing tracks.
mpmRegister('addInstrumentTrack', (args, ctx) => {
  const name = mpmText(args.name);
  if (!name) return mpmFail('name must be a non-empty string');
  return mpmFirstResult(mpmRunTask(ctx, [{ op: 'addInstrumentTrack', name: name }]));
});
