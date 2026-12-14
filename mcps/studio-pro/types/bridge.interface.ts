import type { z } from 'zod';

export type BridgeStatus = { loaded: false; reason: string } | { loaded: true; session: string; ops: string[] };

/** Talks to the MPM Bridge inside Studio Pro. BridgeClient, or a fake in tests. */
export interface Bridge {
  status(): BridgeStatus;
  call(op: string, args?: Record<string, unknown>): Promise<unknown>;
  call<S extends z.ZodType>(op: string, args: Record<string, unknown>, schema: S): Promise<z.infer<S>>;
}

export interface BridgeClientOptions {
  /** The mailbox folder. */
  dir: string;
  /** Rings the MIDI doorbell. */
  ring: () => void;
  timeoutMs?: number;
  ringEveryMs?: number;
  pollMs?: number;
}

export interface BridgeRequest {
  id: string;
  op: string;
  args: Record<string, unknown>;
}
