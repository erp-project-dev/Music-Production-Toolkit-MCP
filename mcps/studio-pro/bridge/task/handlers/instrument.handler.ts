// { name }: adds an empty instrument (MIDI) track with that name, through
// MusicPartFunctions.addInstrumentTrack (found in Studio Pro 8; not documented).
// Needed because an empty instrument track has no mixer channel, so the
// channel-label rename used for audio tracks cannot reach it.
// Studio Pro lists the new track a moment later: the server waits for it.

mptRegister('addInstrumentTrack', (context, op) => {
  const name = typeof op.name === 'string' ? op.name : '';
  if (!name) return { error: 'addInstrumentTrack needs a name' };
  const root = context.functions ? context.functions.root : undefined;
  const mpf = root?.createFunctions ? root.createFunctions('MusicPartFunctions') : null;
  if (!mpf?.addInstrumentTrack) return { error: 'addInstrumentTrack is not available on this Studio Pro version' };
  mpf.addInstrumentTrack(name);
  return { requested: name };
});
