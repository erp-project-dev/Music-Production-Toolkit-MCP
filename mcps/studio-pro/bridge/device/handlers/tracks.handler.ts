// Track operations: list and create.

const kMpmAddCommands: { readonly [type: string]: string } = {
  audioMono: 'Add Audio Track (mono)',
  audioStereo: 'Add Audio Track (stereo)',
  instrument: 'Add Instrument Track',
  folder: 'Add Folder Track',
};

mpmRegister('listTracks', () => {
  const list = mpmTrackList();
  if (!list) return mpmFail('no song open');
  return mpmTracks(list).map((t, i) => {
    const name = mpmTrackName(t);
    return {
      index: i,
      name: name,
      mediaType: mpmText(mpmGet(t, 'mediaType')),
      isFolder: mpmGet(t, 'isFolder') === true || mpmGet(t, 'isFolder') === 1, // Studio Pro 8 gives 1
      color: mpmHex(mpmGet(t, 'color')),
    };
  });
});

// { type: audioMono | audioStereo | instrument | folder }
// Studio Pro names the new track itself; the server renames it afterwards.
mpmRegister('addTrack', (args) => {
  const type = mpmText(args.type);
  const command = type !== null && Object.prototype.hasOwnProperty.call(kMpmAddCommands, type) ? kMpmAddCommands[type] : undefined;
  if (!command) return mpmFail(`type must be one of ${Object.keys(kMpmAddCommands).join(', ')}`);
  const list = mpmTrackList();
  if (!list) return mpmFail('no song open');
  const before = mpmTracks(list);
  const r = mpmCommand('Track', command);
  if (mpmIsFail(r)) return r;
  const added = mpmTracks(list)
    .filter((t) => before.indexOf(t) < 0)
    .map(mpmTrackName);
  // Studio Pro may add the track to the list only after this script returns:
  // then `added` is empty and the server finds the new track by listing again.
  return { added: added, ran: command };
});
