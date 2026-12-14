import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { beforeEach, describe, expect, it } from 'vitest';

import { BridgeClient } from '../client/bridge.client.ts';

let dir: string;

/** A fake bridge: on each ring, answers the pending request like the device would. */
type Answer = { ok: true; result: unknown } | { ok: false; error: string };
interface Request {
  id: string;
  op: string;
  args: Record<string, unknown>;
}

function fakeBridge(answer: (op: string, args: Record<string, unknown>) => Answer | null) {
  return () => {
    const p = join(dir, 'request.json');
    if (!existsSync(p)) return;
    const req = JSON.parse(readFileSync(p, 'utf8')) as Request;
    const res = answer(req.op, req.args);
    if (res) writeFileSync(join(dir, 'response.json'), `﻿${JSON.stringify({ id: req.id, ...res })}\n`);
  };
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'mpm-mailbox-'));
  writeFileSync(join(dir, 'status.json'), JSON.stringify({ protocol: 1, session: 's' }));
});

describe('BridgeClient', () => {
  it('sends a request and returns the result (BOM tolerated)', async () => {
    const client = new BridgeClient({ dir, ring: fakeBridge((op, args) => ({ ok: true, result: { op, args } })), pollMs: 1 });
    await expect(client.call('ping', { a: 1 })).resolves.toEqual({ op: 'ping', args: { a: 1 } });
  });

  it('refuses an op the installed bridge does not list, without sending it', async () => {
    writeFileSync(join(dir, 'status.json'), JSON.stringify({ protocol: 1, session: 's', ops: ['ping'] }));
    const sent: string[] = [];
    const client = new BridgeClient({
      dir,
      ring: fakeBridge((op) => {
        sent.push(op);
        return { ok: true, result: {} };
      }),
      pollMs: 1,
    });
    await expect(client.call('setTempo', { bpm: 120 })).rejects.toMatchObject({ code: 'NEEDS_INPUT' });
    expect(existsSync(join(dir, 'request.json'))).toBe(false);
    expect(sent).toEqual([]);
  });

  it('two clients at once (Claude and Codex) each get their own answer: the mailbox lock makes them take turns', async () => {
    // A slow bridge: it answers a request only on the third ring after it arrived.
    let seen = '';
    let rings = 0;
    const slow = fakeBridge((op, args) => {
      const key = JSON.stringify([op, args]);
      if (key !== seen) {
        seen = key;
        rings = 0;
      }
      return ++rings >= 3 ? { ok: true, result: args } : null;
    });
    const a = new BridgeClient({ dir, ring: slow, pollMs: 1, ringEveryMs: 1 });
    const b = new BridgeClient({ dir, ring: slow, pollMs: 1, ringEveryMs: 1 });
    const results = await Promise.all([a.call('listTracks', { from: 'claude' }), b.call('listTracks', { from: 'codex' })]);
    expect(results).toEqual([{ from: 'claude' }, { from: 'codex' }]);
    expect(existsSync(join(dir, 'lock'))).toBe(false);
  });

  it('takes over a lock left by a client that died', async () => {
    mkdirSync(join(dir, 'lock'));
    writeFileSync(join(dir, 'lock', 'pid'), '999999');
    const client = new BridgeClient({ dir, ring: fakeBridge(() => ({ ok: true, result: 'ok' })), pollMs: 1 });
    await expect(client.call('ping')).resolves.toBe('ok');
  });

  it('turns a bridge error into DAW_REJECTED', async () => {
    const client = new BridgeClient({ dir, ring: fakeBridge(() => ({ ok: false, error: 'no song open' })), pollMs: 1 });
    await expect(client.call('listTracks')).rejects.toMatchObject({ code: 'DAW_REJECTED', message: 'Studio Pro: no song open' });
  });

  it('times out with DAW_TIMEOUT when nobody answers', async () => {
    const client = new BridgeClient({ dir, ring: () => {}, timeoutMs: 60, pollMs: 5 });
    await expect(client.call('ping')).rejects.toMatchObject({ code: 'DAW_TIMEOUT' });
  });

  it('refuses with DAW_UNAVAILABLE when the device never loaded', async () => {
    const empty = mkdtempSync(join(tmpdir(), 'mpm-empty-'));
    const client = new BridgeClient({ dir: empty, ring: () => {} });
    expect(client.status().loaded).toBe(false);
    await expect(client.call('ping')).rejects.toMatchObject({ code: 'DAW_UNAVAILABLE' });
  });

  it('runs calls one at a time (single-slot mailbox)', async () => {
    const seen: string[] = [];
    const client = new BridgeClient({
      dir,
      ring: fakeBridge((op) => {
        seen.push(op);
        return { ok: true, result: op };
      }),
      pollMs: 1,
    });
    const r = await Promise.all([client.call('a'), client.call('b'), client.call('c')]);
    expect(r).toEqual(['a', 'b', 'c']);
    expect(seen).toEqual(['a', 'b', 'c']);
  });
});
