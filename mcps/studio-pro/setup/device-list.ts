// Adds MPM Bridge to Studio Pro's External Devices (MusicDevices.settings), so
// nobody has to do it by hand. Studio Pro keeps this file in memory and writes
// it back when it quits, so it is only edited while Studio Pro is closed.
// Receive From is written too ("Capture/<id>::<name>"). The id is the port's
// CoreMIDI id, which changes every time the server creates the port; Studio Pro
// then finds the port by its name.

import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const MODEL_ID = '{8E1F5B6A-3C42-4D9E-A7B1-2F6C0D9E4A51}'; // MpmBridge.device classID
export const RECEIVE_PORT = `Capture/00000000::${process.env.MPM_MIDI_PORT ?? 'music-production-mcp'}`;
const BOM = '\uFEFF';
const EMPTY = `<?xml version="1.0" encoding="UTF-8"?>
<Settings xmlns:x="https://ccl.dev/xml" name="MusicDevices" version="1">
	<Section path="MusicDeviceList">
		<Attributes>
		</Attributes>
	</Section>
</Settings>
`;

export const settingsFile = (profile: string) => join(profile, 'MusicDevices.settings');

/** Is Studio Pro running? (It would overwrite the file when it quits.) */
export function studioRunning(): boolean {
  try {
    execFileSync('pgrep', ['-x', 'Studio Pro'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

const read = (file: string) => (existsSync(file) ? readFileSync(file, 'utf8').replace(/^\uFEFF/, '') : EMPTY);
const entryRe = new RegExp(
  `\\s*<MusicDeviceDescription\\b[^>]*>\\s*<UID x:id="modelID" uid="${MODEL_ID.replace(/[{}]/g, '\\$&')}"/>[\\s\\S]*?</MusicDeviceDescription>`,
  'g',
);

export function deviceRegistered(profile: string): boolean {
  return read(settingsFile(profile)).includes(`uid="${MODEL_ID}"`);
}

export type RegisterResult = 'added' | 'port-set' | 'already' | 'studio-running';

/** Our entry's opening tag, if registered. */
function ourTag(xml: string): string | null {
  const m = new RegExp(`<MusicDeviceDescription\\b[^>]*>(?=\\s*<UID x:id="modelID" uid="${MODEL_ID.replace(/[{}]/g, '\\$&')}"/>)`).exec(
    xml,
  );
  return m ? m[0] : null;
}

/** Adds the device entry if missing. Backs the file up first (.mpm-backup). */
export function registerDevice(profile: string, running = studioRunning()): RegisterResult {
  const file = settingsFile(profile);
  const tag = ourTag(read(file));
  if (tag?.includes('receivePortID=')) return 'already';
  if (running) return 'studio-running';
  if (tag) {
    // Registered without a port (e.g. added by hand): set Receive From.
    copyFileSync(file, `${file}.mpm-backup`);
    writeFileSync(file, BOM + read(file).replace(tag, tag.replace('>', ` receivePortID="${RECEIVE_PORT}">`)));
    return 'port-set';
  }
  // An empty list is saved as <Attributes/>: open it up first.
  const xml = read(file).replace(/^(\s*)<Attributes\/>/m, '$1<Attributes>\n$1</Attributes>');
  const entry = `\t\t\t<MusicDeviceDescription name="MPM Bridge" receivePortID="${RECEIVE_PORT}">
				<UID x:id="modelID" uid="${MODEL_ID}"/>
				<UID x:id="instanceID" uid="{${randomUUID().toUpperCase()}}"/>
			</MusicDeviceDescription>
`;
  const at = xml.indexOf('</Attributes>');
  if (at < 0) throw new Error(`Unexpected format in ${file}; add MPM Bridge by hand in External Devices.`);
  const lineStart = xml.lastIndexOf('\n', at) + 1;
  if (existsSync(file)) copyFileSync(file, `${file}.mpm-backup`);
  writeFileSync(file, BOM + xml.slice(0, lineStart) + entry + xml.slice(lineStart));
  return 'added';
}

export type UnregisterResult = 'removed' | 'absent' | 'studio-running';

export function unregisterDevice(profile: string, running = studioRunning()): UnregisterResult {
  if (!deviceRegistered(profile)) return 'absent';
  if (running) return 'studio-running';
  const file = settingsFile(profile);
  copyFileSync(file, `${file}.mpm-backup`);
  writeFileSync(file, BOM + read(file).replace(entryRe, ''));
  return 'removed';
}
