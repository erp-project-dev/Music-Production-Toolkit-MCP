// Shared by the track tools: run a step, record whether Studio Pro confirmed it.
import { errorMessage } from '@mpm/core/errors/mpm.error.ts';

import type { Bridge } from '../types/bridge.interface.ts';
import type { Step, StepReport, TrackStyle } from '../types/step.interface.ts';

export async function attempt(steps: Step[], step: string, fn: () => Promise<unknown>): Promise<boolean> {
  try {
    steps.push({ step, ok: true, result: await fn() });
    return true;
  } catch (e) {
    steps.push({ step, ok: false, error: errorMessage(e) });
    return false;
  }
}

/** Name first (later steps find the track by its new name), then pan. */
export async function applyStyle(bridge: Bridge, steps: Step[], track: string, style: TrackStyle): Promise<string> {
  let current = track;
  const { name, pan } = style;
  if (name && name !== current) {
    if (await attempt(steps, 'name', () => bridge.call('setName', { track: current, name }))) current = name;
  }
  if (pan !== undefined) await attempt(steps, 'pan', () => bridge.call('setPan', { track: current, pan }));
  return current;
}

export function report(track: string, steps: Step[]): StepReport {
  return { track, ok: steps.every((s) => s.ok), steps };
}
