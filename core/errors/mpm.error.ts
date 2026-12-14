export type ErrorCode =
  | 'DAW_UNAVAILABLE'
  | 'DAW_TIMEOUT'
  | 'DAW_REJECTED'
  | 'NOT_FOUND'
  | 'AMBIGUOUS'
  | 'ALREADY_EXISTS'
  | 'NEEDS_INPUT'
  | 'NOT_SUPPORTED'
  | 'INVALID_INPUT';

/** An error the AI can act on: a stable code plus a hint about what to do next. */
export class MpmError extends Error {
  readonly code: ErrorCode;
  readonly hint: string | undefined;
  constructor(code: ErrorCode, message: string, hint?: string) {
    super(message);
    this.code = code;
    this.hint = hint;
    this.name = 'MpmError';
  }
}

/** The message of anything thrown (catch variables are `unknown`). */
export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
