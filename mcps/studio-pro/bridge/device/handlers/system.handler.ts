// System operations: liveness and what the open song is.

mpmRegister('ping', () => ({ pong: true, time: Date.now(), ops: Object.keys(MpmHandlers) }));

mpmRegister('song', () => {
  const doc = mpmActiveDocument();
  const list = mpmTrackList();
  if (!doc || !list) return { open: false };
  const path = mpmGet(doc, 'path');
  return {
    open: true,
    title: mpmText(mpmGet(doc, 'title')),
    fileUrl: path ? mpmText(mpmGet(path, 'url')) : null,
    trackCount: mpmTracks(list).length,
  };
});
