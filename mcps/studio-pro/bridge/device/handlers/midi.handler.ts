// Device-side document/playback guards and durable recovery before task edits.
let MpmMidiDocument: HostDocument | null = null;
let MpmMidiSongId = '';
function mpmMidiSong(): MpmResult<{ id: string; title: string | null; fileUrl: string | null }> {
  const doc = mpmActiveDocument();
  if (!doc) return mpmFail('no song open');
  if (doc !== MpmMidiDocument) {
    MpmMidiDocument = doc;
    MpmMidiSongId = mpmNewId();
  }
  return { id: MpmMidiSongId, title: mpmText(doc.title), fileUrl: doc.path ? mpmText(doc.path.url) : null };
}
function mpmMidiIdle(): MpmResult<true> {
  const tp = mpmTransportPanel();
  if (!tp?.findParameter) return mpmFail('no readable song transport');
  const play = tp.findParameter('start'),
    record = tp.findParameter('record');
  if (!play || !record || (play.value !== false && play.value !== 0) || (record.value !== false && record.value !== 0))
    return mpmFail('stop playback and recording before reading/editing MIDI');
  return true;
}
mpmRegister('readMidi', (args, ctx) => {
  const song = mpmMidiSong(),
    idle = mpmMidiIdle();
  if (mpmIsFail(song)) return song;
  if (mpmIsFail(idle)) return idle;
  const value = mpmFirstResult(mpmRunTask(ctx, [{ op: 'readMidi', track: args.track }]));
  return mpmIsFail(value) ? value : { song: song, data: value };
});
mpmRegister('writeMidi', (args, ctx) => {
  const song = mpmMidiSong(),
    idle = mpmMidiIdle();
  if (mpmIsFail(song)) return song;
  if (mpmIsFail(idle)) return idle;
  if (args.songId !== song.id) return mpmFail('the active song changed; read the MIDI track again');
  if (typeof args.expectedState !== 'string' || typeof args.dryRun !== 'boolean')
    return mpmFail('live MIDI precondition and explicit dryRun are required');
  const current = mpmFirstResult(mpmRunTask(ctx, [{ op: 'readMidi', track: args.track }]));
  if (mpmIsFail(current)) return current;
  if (!mpmIsObject(current) || !('stateJson' in current) || current.stateJson !== args.expectedState)
    return mpmFail('live MIDI or routing changed; nothing was edited');
  let backupFile: string | null = null;
  if (!args.dryRun) {
    backupFile = `midi-backup-${mpmNewId()}.json`;
    const backup = { song: song, stateJson: args.expectedState, createdAt: Date.now() };
    ctx.mailbox.write(backupFile, backup);
    if (JSON.stringify(ctx.mailbox.read(backupFile)) !== JSON.stringify(backup))
      return mpmFail('could not verify the recovery snapshot; no MIDI was edited');
  }
  const result = mpmFirstResult(
    mpmRunTask(ctx, [
      {
        op: 'writeMidi',
        track: args.track,
        expectedState: args.expectedState,
        operation: args.operation,
        part: args.part,
        partName: args.partName,
        startBeat: args.startBeat,
        endBeat: args.endBeat,
        notes: args.notes,
        dryRun: args.dryRun,
        backupFile: backupFile,
      },
    ]),
  );
  if (mpmIsFail(result)) return mpmFail(result.mpmError + (backupFile ? `; recovery snapshot: ${backupFile}` : ''));
  return { song: song, data: result, backupFile: backupFile };
});
