// Runs the "MPM Track Edit" task: what a control-surface script cannot do
// (folders, routing) is handed to it through task-request.json / task-result.json.

function mpmTaskResults(v: unknown, id: string): MpmResult<MpmArgs[]> {
  if (!mpmIsObject(v) || !('id' in v) || v.id !== id) return mpmFail('the track edit task did not report back');
  if ('error' in v && typeof v.error === 'string') return mpmFail(v.error);
  if (!('results' in v) || !Array.isArray(v.results)) return mpmFail('the track edit task sent no results');
  return v.results.filter(mpmIsObject) as MpmArgs[];
}

function mpmRunTask(ctx: MpmContext, ops: MpmTaskOp[]): MpmResult<MpmArgs[]> {
  if (!Host.GUI.Commands.findCommand('Track', 'MPM Track Edit'))
    return mpmFail('the MPM Track Edit task is not installed: run the installer, then restart Studio Pro');
  const id = mpmNewId();
  ctx.mailbox.write('task-result.json', { id: null });
  ctx.mailbox.write('task-request.json', { id: id, ops: ops });
  const r = mpmCommand('Track', 'MPM Track Edit');
  if (mpmIsFail(r)) return r;
  return mpmTaskResults(ctx.mailbox.read('task-result.json'), id);
}

function mpmFirstResult(results: MpmResult<MpmArgs[]>): unknown {
  if (mpmIsFail(results)) return results;
  const r = results[0];
  if (!r) return mpmFail('the track edit task returned nothing');
  return typeof r.error === 'string' ? mpmFail(r.error) : r;
}
