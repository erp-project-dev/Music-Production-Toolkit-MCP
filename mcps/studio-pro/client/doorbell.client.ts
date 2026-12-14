// The bridge's doorbell: a note press on a MIDI port the MPM Bridge device
// listens to. Studio Pro scripts have no timer, so the device only wakes when a
// mapped control changes.
//
// Studio Pro listens to one virtual port of that name. Every MCP server
// (Claude, Codex… at the same time) presses it through one daemon per user
// (doorbell.daemon.ts), which owns the port. The first server starts it; it
// stays while any server is connected (the port does not change under Studio
// Pro when one client closes) and quits shortly after the last one leaves.

import { spawn } from 'node:child_process';
import { connect, type Socket } from 'node:net';
import { fileURLToPath } from 'node:url';

import { DOORBELL_SOCKET } from './doorbell.config.ts';

export { DOORBELL_NOTE, VIRTUAL_PORT } from './doorbell.config.ts';

const DAEMON = fileURLToPath(new URL('./doorbell.daemon.ts', import.meta.url));

let relay: Socket | null = null;
let claiming: Promise<boolean> | null = null;
let pending = 0;

function tryConnect(): Promise<Socket | null> {
  return new Promise((resolve) => {
    const sock = connect(DOORBELL_SOCKET);
    sock.once('connect', () => {
      sock.unref();
      sock.on('error', () => {});
      sock.once('close', () => {
        if (relay === sock) relay = null; // daemon gone: the next ring starts it again
      });
      resolve(sock);
    });
    sock.once('error', () => resolve(null));
  });
}

function startDaemon(): void {
  const child = spawn(process.execPath, [...process.execArgv, DAEMON], { detached: true, stdio: 'ignore', env: process.env });
  child.unref();
}

/** Connects to the daemon, starting it if none runs. */
function claim(): Promise<boolean> {
  if (claiming) return claiming;
  claiming = (async () => {
    let sock = await tryConnect();
    if (!sock) {
      startDaemon();
      for (let i = 0; i < 40 && !sock; i++) {
        await new Promise((r) => setTimeout(r, 50));
        sock = await tryConnect();
      }
    }
    relay = sock;
    if (relay && pending) relay.write('n'.repeat(pending));
    pending = 0;
    claiming = null;
    return !!relay;
  })();
  return claiming;
}

/** Ring once. Safe to call repeatedly; the bridge answers each request once. */
export function ring(): void {
  if (relay) relay.write('n');
  else {
    pending = 1;
    void claim();
  }
}

/** Start (or join) the daemon early so Studio Pro finds the port at launch. */
export async function openDoorbell(): Promise<void> {
  await claim();
}
