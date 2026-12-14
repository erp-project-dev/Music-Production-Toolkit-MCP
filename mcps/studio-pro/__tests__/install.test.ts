import { existsSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';

import { install, installed, uninstall } from '../setup/installer.ts';

describe('installer', () => {
  it('installs device + task into a profile, with generated config, and removes them', () => {
    const profile = mkdtempSync(join(tmpdir(), 'mpm-profile-'));
    const mailbox = join(profile, 'mailbox');
    const r = install(profile, mailbox);

    const device = readdirSync(r.device);
    expect(device.sort()).toEqual(['MpmBridge.device', 'MpmComponent.js', 'MpmConfig.js', 'MpmDevice.js', 'MpmSurface.xml']); // one bundled script per entry
    expect(readFileSync(join(r.device, 'MpmComponent.js'), 'utf8')).not.toMatch(/^(import|export) /m);
    expect(readFileSync(join(r.device, 'MpmConfig.js'), 'utf8')).toContain(`"file://${mailbox}/"`);

    const pkg = unzipSync(readFileSync(join(r.task, 'scripts', 'music-production-mcp.package')));
    expect(Object.keys(pkg).sort()).toEqual(['MpmTaskConfig.js', 'MpmTrackTask.js', 'classfactory.xml', 'metainfo.xml']);
    expect(strFromU8(pkg['MpmTaskConfig.js']!)).toContain(mailbox);
    expect(installed(profile)).toEqual({ device: true, task: true });

    uninstall(profile);
    expect(installed(profile)).toEqual({ device: false, task: false });
    expect(existsSync(r.device)).toBe(false);
  });

  it('refuses a profile folder that does not exist', () => {
    expect(() => install('/nonexistent/Studio Pro 8')).toThrow(/profile not found/);
  });
});
