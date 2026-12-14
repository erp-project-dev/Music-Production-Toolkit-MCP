import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { deviceRegistered, MODEL_ID, registerDevice, settingsFile, unregisterDevice } from '../setup/device-list.ts';

const other = `\uFEFF<?xml version="1.0" encoding="UTF-8"?>
<Settings xmlns:x="https://ccl.dev/xml" name="MusicDevices" version="1">
	<Section path="MusicDeviceList">
		<Attributes>
			<MusicDeviceDescription name="FaderPort" receivePortID="Capture/1::FaderPort">
				<UID x:id="modelID" uid="{AAAA}"/>
				<UID x:id="instanceID" uid="{BBBB}"/>
			</MusicDeviceDescription>
		</Attributes>
	</Section>
</Settings>
`;

describe('External Devices registration', () => {
  it('adds MPM Bridge next to existing devices, once, with a backup; removes only it', () => {
    const profile = mkdtempSync(join(tmpdir(), 'mpm-devs-'));
    writeFileSync(settingsFile(profile), other);
    expect(registerDevice(profile, false)).toBe('added');
    const xml = readFileSync(settingsFile(profile), 'utf8');
    expect(xml.startsWith('\uFEFF<?xml')).toBe(true);
    expect(xml).toContain('name="FaderPort"');
    expect(xml).toContain('<MusicDeviceDescription name="MPM Bridge" receivePortID="Capture/00000000::music-production-mcp">');
    expect(xml.match(new RegExp(MODEL_ID.replace(/[{}]/g, '\\$&'), 'g'))).toHaveLength(1);
    expect(existsSync(`${settingsFile(profile)}.mpm-backup`)).toBe(true);
    expect(registerDevice(profile, false)).toBe('already');

    expect(unregisterDevice(profile, false)).toBe('removed');
    expect(readFileSync(settingsFile(profile), 'utf8')).toBe(other);
  });

  it('handles the empty list Studio Pro writes as <Attributes/>', () => {
    const profile = mkdtempSync(join(tmpdir(), 'mpm-devs-'));
    writeFileSync(
      settingsFile(profile),
      '\uFEFF<?xml version="1.0" encoding="UTF-8"?>\n<Settings xmlns:x="https://ccl.dev/xml" name="MusicDevices" version="1">\n\t<Section path="MusicDeviceList">\n\t\t<Attributes/>\n\t</Section>\n</Settings>\n',
    );
    expect(registerDevice(profile, false)).toBe('added');
    expect(readFileSync(settingsFile(profile), 'utf8')).toMatch(
      /<Attributes>\n\t\t\t<MusicDeviceDescription name="MPM Bridge" receivePortID=[^>]*>[\s\S]*<\/Attributes>/,
    );
  });

  it('sets Receive From on an entry added by hand without a port', () => {
    const profile = mkdtempSync(join(tmpdir(), 'mpm-devs-'));
    writeFileSync(
      settingsFile(profile),
      other.replace(
        '</Attributes>',
        `\t<MusicDeviceDescription name="MPM Bridge">\n\t\t\t\t<UID x:id="modelID" uid="${MODEL_ID}"/>\n\t\t\t</MusicDeviceDescription>\n\t\t</Attributes>`,
      ),
    );
    expect(registerDevice(profile, false)).toBe('port-set');
    expect(readFileSync(settingsFile(profile), 'utf8')).toContain(
      'name="MPM Bridge" receivePortID="Capture/00000000::music-production-mcp"',
    );
    expect(registerDevice(profile, false)).toBe('already');
  });

  it('creates the file when Studio Pro has none yet', () => {
    const profile = mkdtempSync(join(tmpdir(), 'mpm-devs-'));
    expect(registerDevice(profile, false)).toBe('added');
    expect(deviceRegistered(profile)).toBe(true);
  });

  it('does not touch the file while Studio Pro is running', () => {
    const profile = mkdtempSync(join(tmpdir(), 'mpm-devs-'));
    writeFileSync(settingsFile(profile), other);
    expect(registerDevice(profile, true)).toBe('studio-running');
    expect(readFileSync(settingsFile(profile), 'utf8')).toBe(other);
  });
});
