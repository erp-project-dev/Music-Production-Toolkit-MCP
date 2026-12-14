import { existsSync, readdirSync, realpathSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';

import { MpmError } from '@mpm/core/errors/mpm.error.ts';
import { readMidi } from '@mpm/core/midi/midi-file.util.ts';

import { EZBASS, KEY_SWITCH_ZONE, noteName } from '../data/layout.data.ts';

/** EZbass's own MIDI library (installed with EZbass and its EBX). */
export const LIBRARY_ENV = 'MPM_EZBASS_MIDI';
export const libraryRoot = (): string => process.env[LIBRARY_ENV] || '/Library/Application Support/EZbass/MIDI';

/** "055@Straight_4#4" → "Straight 4/4", "100@_Pop#Rock" → "Pop/Rock". */
export const cleanName = (part: string): string =>
  part
    .replace(/^[\d-]*S?\d*@_?/, '')
    .replace(/_/g, ' ')
    .replace(/#/g, '/');

/**
 * Toontrack lays groups out as siblings: a header folder ("100@_Pop#Rock",
 * "066-S010@_Ballad_66_BPM") followed by its members ("105@Straight_4#4",
 * "066-S012@Verse"). A member's label is its header's plus its own.
 */
function labeller(root: string) {
  const siblings = new Map<string, string[]>();
  const list = (dir: string) => {
    let names = siblings.get(dir);
    if (!names) {
      names = readdirSync(join(root, dir), { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name)
        .sort();
      siblings.set(dir, names);
    }
    return names;
  };
  return (path: string): string => {
    const parts = path.split(sep);
    const labels = parts.map((part, i) => {
      if (i === parts.length - 1) return part.replace(/\.mid$/i, '').replace(/_/g, ' ');
      const dir = parts.slice(0, i).join(sep);
      const names = list(dir);
      const header = names
        .slice(0, names.indexOf(part))
        .reverse()
        .find((n) => n.includes('@_'));
      return header && !part.includes('@_') ? `${cleanName(header)} › ${cleanName(part)}` : cleanName(part);
    });
    return labels.slice(1).join(' › ');
  };
}

function midiFiles(root: string, prefix = ''): string[] {
  return readdirSync(join(root, prefix), { withFileTypes: true }).flatMap((item) => {
    if (item.isSymbolicLink()) return [];
    const name = join(prefix, item.name);
    return item.isDirectory() ? midiFiles(root, name) : item.isFile() && /\.mid$/i.test(item.name) ? [name] : [];
  });
}

export function grooves(input: {
  query?: string | undefined;
  relativePath?: string | undefined;
  offset?: number | undefined;
  limit?: number | undefined;
}) {
  const configured = resolve(libraryRoot());
  if (!existsSync(configured))
    return {
      available: false,
      root: configured,
      reason: `EZbass MIDI library not found. Set ${LIBRARY_ENV} if it is installed elsewhere.`,
    };
  const root = realpathSync(configured);
  if (input.relativePath) {
    const selected = realpathSync(resolve(root, input.relativePath));
    const path = relative(root, selected);
    if (isAbsolute(input.relativePath) || path === '..' || path.startsWith(`..${sep}`) || !/\.mid$/i.test(path))
      throw new MpmError('INVALID_INPUT', 'Choose a relative .mid path inside the EZbass MIDI library.');
    const { midi: _midi, ...pattern } = readMidi(selected, { skipZeroLength: true });
    const notes = pattern.tracks.flatMap((t) => t.notes);
    const { low, high } = EZBASS.playable;
    const bass = notes.filter((n) => n.pitch >= low && n.pitch <= high);
    const switches = notes.filter((n) => n.pitch >= KEY_SWITCH_ZONE.low && n.pitch <= KEY_SWITCH_ZONE.high).length;
    return {
      available: true,
      relativePath: path,
      name: labeller(root)(path),
      pattern,
      observed: {
        bassNotes: bass.length,
        range: bass.length ? `${noteName(Math.min(...bass.map((n) => n.pitch)))}–${noteName(Math.max(...bass.map((n) => n.pitch)))}` : null,
        ignoredKeySwitches: switches,
      },
      note: 'A starting point: adapt it to the song (key, chords, tempo, meter). Copy only the plain notes: key switches (slap, slides, mutes) are not written.',
      soundChecked: false,
    };
  }
  const all = midiFiles(root).sort();
  const words = (input.query ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  const label = labeller(root);
  const named = all.map((path) => ({ relativePath: path, name: label(path) }));
  const matches = named.filter((g) => words.every((w) => g.name.toLowerCase().includes(w)));
  const offset = input.offset ?? 0,
    limit = input.limit ?? 12;
  return {
    available: true,
    totalFiles: all.length,
    matched: matches.length,
    results: matches.slice(offset, offset + limit),
    nextOffset: offset + limit < matches.length ? offset + limit : null,
    soundChecked: false,
  };
}
