// { folder, tracks: [names], create }: moves tracks into a folder track,
// creating it first when asked. One undo step.
// The folder is expanded first: tracks inside a collapsed folder drop out of
// the track list scripts see (as Studio One's own folder script does).

mptRegister('moveToFolder', (context, op) => {
  const fns = context.functions;
  const folderName = typeof op.folder === 'string' ? op.folder : '';
  if (!fns || !folderName) return { error: 'moveToFolder needs a folder name' };
  const ts = mptTracks(context);
  let folder: HostTrack | null = null;
  // Studio Pro 8 flags folders with isFolder = 1, not true.
  for (const t of ts) if (t.name === folderName && (t.isFolder === true || t.isFolder === 1)) folder = t;
  let created = false;
  if (!folder && op.create === true && fns.addTrack) {
    fns.executeImmediately = true;
    const tl = context.mainTrackList;
    const at = tl?.getInsertPosition ? tl.getInsertPosition() : 0;
    folder = fns.addTrack('FolderTrack', at, folderName);
    created = !!folder;
  }
  if (!folder) return { error: `no folder track named ${folderName}` };
  if (!fns.moveToFolder) return { error: 'moveToFolder is not available' };
  const folders = context.editor?.model ? context.editor.model.folders : undefined;
  if (folders?.isExpanded && folders.toggleExpand && !folders.isExpanded(folder)) folders.toggleExpand(folder);
  const moved: string[] = [];
  const missing: string[] = [];
  const names = Array.isArray(op.tracks) ? op.tracks.filter((n): n is string => typeof n === 'string') : [];
  for (const name of names) {
    let hit: HostTrack | null = null;
    for (const t of ts) if (t.name === name && t !== folder) hit = t;
    if (hit) {
      fns.moveToFolder(folder, hit);
      moved.push(name);
    } else missing.push(name);
  }
  return { folder: folderName, created: created, moved: moved, missing: missing };
});
