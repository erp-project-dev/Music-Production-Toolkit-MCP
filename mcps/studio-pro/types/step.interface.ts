/** One step of a multi-step tool, as confirmed (or not) by Studio Pro. */
export interface Step {
  step: string;
  ok: boolean;
  result?: unknown;
  error?: string;
}

/** What multi-step tools return: every step, never hiding the failed ones. */
export interface StepReport {
  track: string;
  ok: boolean;
  steps: Step[];
}

export interface TrackStyle {
  name?: string | undefined;
  /** -100 (hard left) … 0 … 100 (hard right). */
  pan?: number | undefined;
}
