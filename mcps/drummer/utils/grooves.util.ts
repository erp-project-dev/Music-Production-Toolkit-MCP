import { existsSync, readdirSync, realpathSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';

import { MpmError } from '@mpm/core/errors/mpm.error.ts';
import { readMidi } from '@mpm/core/midi/midi-file.util.ts';

const SECTIONS: Record<string, string> = {
  intro: 'Intro',
  verse: 'Verse',
  'pre-chorus': 'Pre-Chorus',
  chorus: 'Chorus',
  bridge: 'Bridge',
  solo: 'Solo',
  outro: 'Outro',
  fills: 'Fills',
  builds: 'Builds',
};
const FEELS: Record<string, string> = { standard: 'Standard Backbeat', 'half-time': 'Half-Time', 'double-time': 'Double-Time' };
/** The user's own folder of MIDI grooves; there is no default location. */
export const GROOVES_ENV = 'MPM_GROOVES_DIR';
export const groovesRoot = (): string | undefined => process.env[GROOVES_ENV] || undefined;

export const GROOVE_RULES = {
  reference: 'Grooves are rhythmic/accent/transition references. Compose the complete adapted performance in memory, then commit once.',
  quantization:
    '100% on the explicit binary or triplet grid; no swing or temporal humanization. Do not import source triplets into a straight-grid song automatically.',
  velocity:
    "Keep the groove's dynamics unless the user asks for other rules (velocityPolicy strong-backbeat). Preserve intentional ghosts.",
  articulation:
    'Source pitches/articulations are not a verified target map. Match musical function to the actual loaded kit/map; do not copy source Snare40 to Center38 or hi-hat openings blindly.',
  timing: "Adapt to the current song tempo and every meter change. A groove's own tempo and meter are not the song's.",
};

function paths(root: string, prefix = ''): string[] {
  return readdirSync(join(root, prefix), { withFileTypes: true }).flatMap((item) => {
    if (item.isSymbolicLink()) return [];
    const name = join(prefix, item.name);
    return item.isDirectory() ? paths(root, name) : item.isFile() && /\.mid$/i.test(item.name) ? [name] : [];
  });
}
export function referenceGrooves(input: {
  section?: string | undefined;
  feel?: string | undefined;
  query?: string | undefined;
  relativePath?: string | undefined;
  offset?: number | undefined;
  limit?: number | undefined;
}) {
  const folder = groovesRoot();
  if (!folder)
    return {
      available: false,
      reason: `No groove folder configured. Ask the user for a folder of MIDI grooves and to set ${GROOVES_ENV} in the MCP server's environment.`,
    };
  const configured = resolve(folder);
  if (!existsSync(configured))
    return { available: false, root: configured, reason: `${GROOVES_ENV} points to a folder that does not exist.` };
  const root = realpathSync(configured);
  if (input.relativePath) {
    const selected = realpathSync(resolve(root, input.relativePath));
    const path = relative(root, selected);
    if (isAbsolute(input.relativePath) || path === '..' || path.startsWith(`..${sep}`) || !/\.mid$/i.test(path))
      throw new MpmError('INVALID_INPUT', 'Choose a relative MIDI path inside the groove folder.');
    const { midi: _midi, ...pattern } = readMidi(selected);
    const notes = pattern.tracks.flatMap((t) => t.notes);
    const pitches = [...new Set(notes.map((n) => n.pitch))].sort((a, b) => a - b);
    return {
      available: true,
      root,
      relativePath: path,
      scope: 'source-reference-only',
      rules: GROOVE_RULES,
      pattern,
      observed: {
        pitchVelocities: pitches.map((pitch) => {
          const values = notes
            .filter((n) => n.pitch === pitch)
            .map((n) => n.velocity)
            .sort((a, b) => a - b);
          return {
            pitch,
            notes: values.length,
            min: values[0],
            max: values[values.length - 1],
            median: values[Math.floor(values.length / 2)],
          };
        }),
        onsetsOffStraight32: notes.filter((n) => Math.abs(n.beat * 8 - Math.round(n.beat * 8)) > 1e-7).length,
        onsetsOffTwelfthQuarter: notes.filter((n) => Math.abs(n.beat * 12 - Math.round(n.beat * 12)) > 1e-7).length,
      },
      soundChecked: false,
    };
  }
  const all = paths(root).sort();
  const matches = all.filter((path) => {
    const parts = path.split(sep);
    const section = input.section ? SECTIONS[input.section] : undefined;
    const feel = input.feel ? FEELS[input.feel] : undefined;
    return (
      (!section || parts.some((p) => p.replace(/^\d+\s+/, '') === section)) &&
      (!feel || parts.some((p) => p.replace(/^\d+\s+/, '') === feel)) &&
      (!input.query || path.toLowerCase().includes(input.query.toLowerCase()))
    );
  });
  const offset = input.offset ?? 0,
    limit = input.limit ?? 12;
  return {
    available: true,
    root,
    scope: 'source-reference-only',
    totalFiles: all.length,
    matched: matches.length,
    results: matches.slice(offset, offset + limit),
    nextOffset: offset + limit < matches.length ? offset + limit : null,
    rules: GROOVE_RULES,
    activePluginLibrary: 'not determined by these groove files',
    soundChecked: false,
  };
}
