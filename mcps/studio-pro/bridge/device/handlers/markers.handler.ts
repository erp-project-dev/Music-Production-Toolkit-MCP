// Marker/Insert Named accepts Name at the playhead. Bar conversion goes through
// the transport's own musical-time parser, never a BPM/4/4 seconds estimate.
// References: studioonetoolbox.com/macrodocumentation; upstream marker recall
// approach in NeanderthalMan/studio-one-mcp.

function mpmCanLocate(p: HostValueParam | null): p is MpmMarkerPosition {
  return !!p && typeof p.setValue === 'function' && typeof p.fromString === 'function';
}

function mpmMarkerContext(): MpmResult<MpmMarkerContext> {
  const document = mpmActiveDocument(),
    tp = mpmTransportPanel();
  if (!document || !mpmTrackList() || !tp?.findParameter) return mpmFail('no song open');
  const position = tp.findParameter('primaryTime');
  const play = tp.findParameter('start'),
    record = tp.findParameter('record');
  if (!play || !record || (play.value !== 0 && play.value !== false) || (record.value !== 0 && record.value !== false))
    return mpmFail('stop playback and recording before working with markers; transport state must be readable');
  const format = tp.findParameter('primaryTimeFormat');
  // Studio Pro 8 has no PreSonus.TimeFormat; the parameter's own display text says "Bars".
  const musical = typeof PreSonus.TimeFormat === 'object' && PreSonus.TimeFormat ? PreSonus.TimeFormat.kMusical : undefined;
  const bars = !!format && (musical !== undefined ? format.value === musical : String(format.string) === 'Bars');
  if (!bars) return mpmFail('set the transport time display to Bars before working with markers');
  if (!mpmCanLocate(position) || typeof position.value !== 'number' || !isFinite(position.value))
    return mpmFail('musical position parser or cursor restore is not available');
  return { position: position, play: play, record: record, document: document };
}

function mpmMarkerIdle(ctx: MpmMarkerContext): boolean {
  return (
    mpmActiveDocument() === ctx.document &&
    (ctx.play.value === 0 || ctx.play.value === false) &&
    (ctx.record.value === 0 || ctx.record.value === false)
  );
}

/** Restores the cursor even after a failed preflight or a partially applied batch. */
function mpmAtMarkerCursor<T>(run: (ctx: MpmMarkerContext) => MpmResult<T>): MpmResult<{ result: T; restored: boolean }> {
  const ctx = mpmMarkerContext();
  if (mpmIsFail(ctx)) return ctx;
  const home = ctx.position.value;
  if (typeof home !== 'number') return mpmFail('cursor position is not readable');
  let result: MpmResult<T>;
  let restored = false;
  try {
    result = run(ctx);
  } finally {
    // Do not move a different document's cursor if the active song changed.
    if (mpmMarkerIdle(ctx)) {
      ctx.position.setValue(home, true);
      const after = ctx.position.value;
      restored = typeof after === 'number' && Math.abs(after - home) < 0.000001;
    }
  }
  if (mpmIsFail(result)) return restored ? result : mpmFail(`${result.mpmError}; cursor was not restored, inspect Studio Pro`);
  return { result: result, restored: restored };
}

function mpmReadMarkers(ctx: MpmMarkerContext): MpmResult<{ markers: MpmLiveMarker[]; complete: boolean }> {
  const cmds = Host.GUI.Commands;
  // Missing slots are unsupported, not evidence of an empty song.
  for (let n = 1; n <= 20; n++)
    if (!cmds.findCommand('Marker', `Recall Marker ${n}`)) return mpmFail('marker recall commands are not available');
  const markers: MpmLiveMarker[] = [];
  for (let n = 1; n <= 20; n++) {
    if (!mpmMarkerIdle(ctx)) return mpmFail('song or playback state changed while reading markers');
    const name = `Recall Marker ${n}`;
    if (!cmds.interpretCommand('Marker', name, true)) continue;
    if (!cmds.interpretCommand('Marker', name)) return mpmFail(`Studio Pro did not recall marker ${n}`);
    const seconds = ctx.position.value,
      display = ctx.position.string;
    if (typeof seconds !== 'number' || !isFinite(seconds) || typeof display !== 'string') return mpmFail('marker position is not readable');
    markers.push({ number: n, seconds: seconds, position: display });
  }
  return { markers: markers, complete: !markers.some((m) => m.number === 20) };
}

mpmRegister('markers', () => {
  const session = mpmAtMarkerCursor(mpmReadMarkers);
  if (mpmIsFail(session)) return session;
  return session.restored ? session.result : mpmFail('marker positions were read but the cursor was not restored; inspect Studio Pro');
});
