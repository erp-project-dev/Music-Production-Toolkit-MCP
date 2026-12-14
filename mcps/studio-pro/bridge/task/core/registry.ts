// Task operations register here by name; mptApply runs a request's ops in order.

const MpmTaskOps: { [name: string]: MptHandler } = {};

function mptRegister(op: string, fn: MptHandler): void {
  MpmTaskOps[op] = fn;
}

function mptIsObject(v: unknown): v is object {
  return typeof v === 'object' && v !== null;
}

function mptTracks(context: HostTaskContext): HostTrack[] {
  const out: HostTrack[] = [];
  const tl = context.mainTrackList;
  if (!tl || typeof tl.numTracks !== 'number') return out;
  for (let i = 0; i < tl.numTracks; i++) {
    const t = tl.getTrack(i);
    if (t && out.indexOf(t) < 0) out.push(t);
  }
  return out;
}

function mptAsOp(v: unknown): MptOp | null {
  return mptIsObject(v) && 'op' in v && typeof v.op === 'string' ? (v as MptOp) : null;
}

function mptAsRequest(v: unknown): MptRequest | null {
  if (!mptIsObject(v) || !('id' in v) || typeof v.id !== 'string' || !('ops' in v) || !Array.isArray(v.ops)) return null;
  const ops: MptOp[] = [];
  for (const item of v.ops) {
    const op = mptAsOp(item);
    if (op) ops.push(op);
  }
  return { id: v.id, ops: ops };
}

function mptApply(context: HostTaskContext, ops: readonly MptOp[]): MptResult[] {
  return ops.map((op) => {
    const fn = Object.prototype.hasOwnProperty.call(MpmTaskOps, op.op) ? MpmTaskOps[op.op] : undefined;
    return fn ? Object.assign({ op: op.op }, fn(context, op)) : { op: op.op, error: `unknown task op ${op.op}` };
  });
}
