// Contracts of the MPM Track Edit task.

/** One op from task-request.json: fields arrive from JSON and are checked. */
interface MptOp {
  readonly op: string;
  readonly [key: string]: unknown;
}
type MptResult = { readonly [key: string]: unknown };
/** A task operation: returns its result fields, or { error }. */
type MptHandler = (context: HostTaskContext, op: MptOp) => MptResult;
interface MptRequest {
  readonly id: string;
  readonly ops: readonly MptOp[];
}
