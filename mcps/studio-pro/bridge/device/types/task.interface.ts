/** One operation sent to the MPM Track Edit task (see task/types/task.interface.ts). */
interface MpmTaskOp {
  readonly op: string;
  readonly [key: string]: unknown;
}
