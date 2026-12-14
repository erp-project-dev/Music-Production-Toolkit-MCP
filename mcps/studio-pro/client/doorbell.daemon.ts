// The doorbell's owner: one process per user, apart from every MCP server.
// It publishes the virtual MIDI port and presses it for whoever connects to its
// socket (Claude, Codex… any number at once). It outlives the server that
// started it while another one is connected, and quits on its own GRACE_MS
// after the last one leaves: nothing keeps running once no agent works.
//
// Started by doorbell.client.ts (detached); not run by hand.

import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { connect, createServer } from 'node:net';

import type { Output as MidiOutput } from '@julusian/midi';

import { errorMessage } from '@mpm/core/errors/mpm.error.ts';

import { DOORBELL_NOTE, DOORBELL_SOCKET, VIRTUAL_PORT } from './doorbell.config.ts';

const LOCK = `${DOORBELL_SOCKET}.lock`;
/** How long it waits with no MCP server connected before quitting (a client restart fits). */
const GRACE_MS = Number(process.env.MPM_DOORBELL_GRACE_MS ?? 15_000);

const log = (msg: string) => process.stderr.write(`music-production-mcp doorbell: ${msg}\n`);

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/** One daemon at a time: the lock names its pid; a dead owner's lock is taken over. */
function takeLock(): boolean {
  try {
    mkdirSync(LOCK);
  } catch {
    const pid = Number(readFileSync(`${LOCK}/pid`, { encoding: 'utf8', flag: 'a+' }).trim());
    if (pid && alive(pid)) return false;
    rmSync(LOCK, { recursive: true, force: true });
    try {
      mkdirSync(LOCK);
    } catch {
      return false; // another daemon won the takeover
    }
  }
  writeFileSync(`${LOCK}/pid`, String(process.pid));
  return true;
}

/** Whether a daemon already answers on the socket. */
const answering = () =>
  new Promise<boolean>((resolve) => {
    const s = connect(DOORBELL_SOCKET);
    s.once('connect', () => {
      s.destroy();
      resolve(true);
    });
    s.once('error', () => resolve(false));
  });

async function main(): Promise<void> {
  if (!takeLock() || (await answering())) return;
  let output: MidiOutput | null = null;
  try {
    const { Output } = await import('@julusian/midi');
    output = new Output();
    output.openVirtualPort(VIRTUAL_PORT);
  } catch (e) {
    log(`MIDI unavailable (${errorMessage(e)}). Run npm install.`);
  }
  const press = () => {
    output?.sendMessage([0x90, DOORBELL_NOTE, 127]);
    output?.sendMessage([0x90, DOORBELL_NOTE, 0]);
  };
  rmSync(DOORBELL_SOCKET, { force: true });
  let clients = 0;
  let idle: NodeJS.Timeout | null = null;
  const waitOrQuit = () => {
    if (idle) clearTimeout(idle);
    idle = clients === 0 ? setTimeout(() => process.exit(0), GRACE_MS) : null;
  };
  const server = createServer((c) => {
    clients++;
    waitOrQuit();
    c.once('close', () => {
      clients--;
      waitOrQuit();
    });
    c.on('error', () => {});
    c.on('data', (buf) => {
      for (let i = 0; i < buf.length; i++) press();
    });
  });
  server.on('error', (e) => {
    log(errorMessage(e));
    process.exit(1);
  });
  server.listen(DOORBELL_SOCKET, waitOrQuit);
  const cleanup = () => {
    rmSync(DOORBELL_SOCKET, { force: true });
    rmSync(LOCK, { recursive: true, force: true });
  };
  process.once('exit', cleanup);
  for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP'] as const) process.once(sig, () => process.exit(0));
}

void main();
