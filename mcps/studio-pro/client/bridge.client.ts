// Server side of the file mailbox (bridge/device/core/mailbox.ts is the other side).

import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type { z } from 'zod';

import { MpmError } from '@mpm/core/errors/mpm.error.ts';

import type { Bridge, BridgeClientOptions, BridgeRequest, BridgeStatus } from '../types/bridge.interface.ts';

import { ResponseSchema, StatusSchema } from './protocol.schema.ts';

/** Parsed JSON or null (missing, half-written). Studio Pro writes a BOM. */
function readJson(path: string): unknown {
  try {
    return JSON.parse(readFileSync(path, 'utf8').replace(/^﻿/, '')) as unknown;
  } catch {
    return null;
  }
}

/** A lock older than this is from a request that died midway. */
const STALE_LOCK_MS = 60_000;

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/**
 * The mailbox has one slot, shared by every MCP server on this machine (Claude,
 * Codex… at once): each request takes this lock first, so none overwrites
 * another's. A lock whose owner died, or that is too old, is taken over.
 */
async function withMailboxLock<T>(dir: string, waitMs: number, pollMs: number, fn: () => Promise<T>): Promise<T> {
  const lock = join(dir, 'lock');
  const deadline = Date.now() + waitMs;
  for (;;) {
    try {
      mkdirSync(lock);
      writeFileSync(join(lock, 'pid'), String(process.pid));
      break;
    } catch {
      let stale = false;
      try {
        const pid = Number(readFileSync(join(lock, 'pid'), 'utf8').trim());
        stale = (pid > 0 && !alive(pid)) || Date.now() - statSync(lock).mtimeMs > STALE_LOCK_MS;
      } catch {
        stale = Date.now() - (statSync(lock, { throwIfNoEntry: false })?.mtimeMs ?? 0) > STALE_LOCK_MS;
      }
      if (stale) {
        rmSync(lock, { recursive: true, force: true });
        continue;
      }
      if (Date.now() >= deadline)
        throw new MpmError(
          'DAW_TIMEOUT',
          'Studio Pro is busy with a request from another AI client.',
          'Try again in a moment. Nothing was sent.',
        );
      await new Promise((r) => setTimeout(r, pollMs));
    }
  }
  try {
    return await fn();
  } finally {
    rmSync(lock, { recursive: true, force: true });
  }
}

export class BridgeClient implements Bridge {
  private queue: Promise<unknown> = Promise.resolve();

  private readonly opts: BridgeClientOptions;
  constructor(opts: BridgeClientOptions) {
    this.opts = opts;
  }

  /** Whether the device has loaded. Only call('ping') proves it is alive. */
  status(): BridgeStatus {
    const parsed = StatusSchema.safeParse(readJson(join(this.opts.dir, 'status.json')));
    if (!parsed.success)
      return {
        loaded: false,
        reason: 'No status.json: add "MPM Bridge" under Studio Pro → Settings → External Devices, then restart Studio Pro.',
      };
    if (parsed.data.closed) return { loaded: false, reason: 'Studio Pro closed the bridge (song or app closed).' };
    return { loaded: true, session: parsed.data.session, ops: parsed.data.ops ?? [] };
  }

  /**
   * Sends one request (one at a time: the mailbox has a single slot).
   * With a schema, the result is validated and typed; without, it is unknown.
   */
  call(op: string, args?: Record<string, unknown>): Promise<unknown>;
  call<S extends z.ZodType>(op: string, args: Record<string, unknown>, schema: S): Promise<z.infer<S>>;
  call(op: string, args: Record<string, unknown> = {}, schema?: z.ZodType): Promise<unknown> {
    const run = async (): Promise<unknown> => {
      const result = await this.send({ id: randomUUID(), op, args });
      if (!schema) return result;
      const parsed = schema.safeParse(result);
      if (!parsed.success) throw new MpmError('DAW_REJECTED', `Unexpected answer from Studio Pro to "${op}": ${parsed.error.message}`);
      return parsed.data;
    };
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => {});
    return p;
  }

  private async send(req: BridgeRequest): Promise<unknown> {
    const { dir, timeoutMs = 5000, pollMs = 20 } = this.opts;
    const status = this.status();
    if (!status.loaded)
      throw new MpmError(
        'DAW_UNAVAILABLE',
        `Studio Pro bridge not loaded. ${status.reason}`,
        'Open Studio Pro with a song. Call fender_status: it says whether the bridge still needs installing.',
      );
    // The bridge lists its operations in status.json: a missing one means the
    // installed bridge is older than this server.
    if (status.ops.length && !status.ops.includes(req.op))
      throw new MpmError(
        'NEEDS_INPUT',
        `The Studio Pro bridge installed is older than this server: it has no "${req.op}" operation. Nothing was changed.`,
        'Ask the user to quit Studio Pro, then run `node mcps/studio-pro/server.ts install` and open Studio Pro again.',
      );
    mkdirSync(dir, { recursive: true });
    return withMailboxLock(dir, timeoutMs, pollMs, () => this.exchange(req));
  }

  private async exchange(req: BridgeRequest): Promise<unknown> {
    const { dir, ring, timeoutMs = 5000, ringEveryMs = 150, pollMs = 20 } = this.opts;
    const tmp = join(dir, `request.${req.id}.tmp`);
    writeFileSync(tmp, `${JSON.stringify(req)}\n`);
    renameSync(tmp, join(dir, 'request.json')); // atomic: the bridge never sees half a file
    const deadline = Date.now() + timeoutMs;
    let lastRing = 0;
    while (Date.now() < deadline) {
      if (Date.now() - lastRing >= ringEveryMs) {
        ring();
        lastRing = Date.now();
      }
      await new Promise((r) => setTimeout(r, pollMs));
      const res = ResponseSchema.safeParse(readJson(join(dir, 'response.json')));
      if (res.success && res.data.id === req.id) {
        if (!res.data.ok) throw new MpmError('DAW_REJECTED', `Studio Pro: ${res.data.error}`);
        return res.data.result;
      }
    }
    throw new MpmError(
      'DAW_TIMEOUT',
      `Studio Pro did not answer "${req.op}" within ${timeoutMs} ms.`,
      'Is Studio Pro running with MPM Bridge receiving from the "music-production-mcp" MIDI port?',
    );
  }
}
