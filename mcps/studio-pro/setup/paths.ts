// Where things live on this machine. Every path can be overridden by env var.

import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

import { dataDir } from '@mpm/core/mcp/data-dir.util.ts';

const home = homedir();

/** Studio Pro / Studio One user profiles, newest version first. */
export function studioProfiles(): string[] {
  const forced = process.env.MPM_STUDIO_PROFILE;
  if (forced) return [forced];
  const roots = [join(home, 'Library/Application Support/Fender'), join(home, 'Library/Application Support/PreSonus')];
  const out: string[] = [];
  for (const r of roots) {
    if (!existsSync(r)) continue;
    for (const d of readdirSync(r)) if (/^Studio (One|Pro)/.test(d)) out.push(join(r, d));
  }
  const version = (p: string) => Number(/(\d+)[^/]*$/.exec(p)?.[1] ?? 0);
  return out.sort((a, b) => version(b) - version(a));
}

export { dataDir };
export const mailboxDir = join(dataDir, 'fender-studio', 'mailbox');
