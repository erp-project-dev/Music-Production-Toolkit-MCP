// Folder operations, through the MPM Track Edit task (core/task.util.ts).

// { folder, tracks: [names], create }   one undo step
mpmRegister('moveToFolder', (args, ctx) => {
  const folder = mpmText(args.folder);
  if (!folder) return mpmFail('folder must be a non-empty string');
  const tracks = Array.isArray(args.tracks) ? args.tracks.filter((t): t is string => typeof t === 'string') : [];
  return mpmFirstResult(mpmRunTask(ctx, [{ op: 'moveToFolder', folder: folder, tracks: tracks, create: args.create === true }]));
});
