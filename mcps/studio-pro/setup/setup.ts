import { fileURLToPath } from 'node:url';

// The provider's CLI setup: install / uninstall / status of the bridge.
import type { ProviderSetup } from '@mpm/core/contracts/provider.contract.ts';

import { deviceRegistered, registerDevice, studioRunning, unregisterDevice } from './device-list.ts';
import { install, installed, uninstall } from './installer.ts';
import { mailboxDir, studioProfiles } from './paths.ts';

function profile(target: string | undefined): string {
  const p = target ?? studioProfiles()[0];
  if (!p) throw new Error('No Studio Pro profile found. Pass --target "<…/Fender/Studio Pro 8>".');
  return p;
}

const REGISTER = {
  added: 'MPM Bridge added to External Devices.',
  'port-set': 'MPM Bridge: Receive From set to music-production-mcp.',
  already: 'MPM Bridge is already in External Devices.',
  'studio-running': 'Studio Pro is open: quit it (⌘Q) and run install again to add MPM Bridge to External Devices.',
} as const;

export const fenderSetup: ProviderSetup = {
  plan({ target }) {
    const p = target ?? studioProfiles()[0] ?? '<Studio Pro profile>';
    return [
      `MPM Bridge (two scripts) in your Studio Pro profile: ${p}.`,
      'MPM Bridge added to Studio Pro > External Devices.',
      `A mailbox folder for the bridge: ${mailboxDir}.`,
    ];
  },
  requirements({ target }) {
    const p = target ?? studioProfiles()[0];
    const running = studioRunning();
    return [
      {
        name: 'Studio Pro profile',
        ok: !!p,
        found: p ?? null,
        need: 'Studio Pro 8 installed and opened once',
        fix: 'Open Studio Pro once, or pass --target "<…/Fender/Studio Pro 8>".',
      },
      {
        name: 'Studio Pro closed',
        ok: !running,
        found: running ? 'open' : 'closed',
        need: 'closed while installing',
        fix: 'Quit Studio Pro (⌘Q) and run install again.',
      },
    ];
  },
  install({ target }) {
    const p = profile(target);
    const r = install(p);
    const reg = registerDevice(p);
    return [
      'Installed MPM Bridge:',
      `  device:  ${r.device}`,
      `  task:    ${r.task}`,
      `  mailbox: ${r.mailbox}`,
      `  ${REGISTER[reg]}`,
      '',
      reg === 'studio-running'
        ? 'Next: quit Studio Pro, run install again, then open your AI client and Studio Pro.'
        : 'Next: open your AI client (it creates the MIDI port), then open Studio Pro. Nothing to set up inside it.',
    ].join('\n');
  },
  uninstall({ target }) {
    const p = profile(target);
    uninstall(p);
    const r = unregisterDevice(p);
    return r === 'studio-running'
      ? 'Removed the files. Studio Pro is open: quit it and run uninstall again to remove MPM Bridge from External Devices.'
      : 'Removed, including MPM Bridge from External Devices.';
  },
  status() {
    const p = studioProfiles()[0];
    return { profile: p ?? null, installed: p ? { ...installed(p), registered: deviceRegistered(p) } : null, mailbox: mailboxDir };
  },
};

/**
 * What is missing from the setup, for the AI to offer (never to run on its
 * own): null when installed, otherwise the reason and the command.
 */
export function setupNeeded(): { reason: string; command: string } | null {
  const p = studioProfiles()[0];
  const command = `node "${fileURLToPath(new URL('../server.ts', import.meta.url))}" install`;
  if (!p) return { reason: 'No Studio Pro 8 profile found on this Mac (Studio Pro not installed or never opened).', command };
  const i = installed(p);
  if (!i.device || !i.task) return { reason: 'The MPM Bridge is not installed in Studio Pro.', command };
  if (!deviceRegistered(p)) return { reason: "The MPM Bridge is installed but not in Studio Pro's External Devices.", command };
  return null;
}
